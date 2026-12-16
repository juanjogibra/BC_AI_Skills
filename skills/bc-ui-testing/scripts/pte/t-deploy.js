// args: <.app> <nombreApp> <versión> <entorno1,entorno2,...> [go|check]
// Despliegue PTE en varios entornos "en rueda" (idea del usuario, 16/12/2026):
//   1) sube el .app a cada entorno, uno tras otro, sin esperar a que se instale;
//   2) recorre los entornos en rueda mirando la 2508 (≈4 s cada consulta);
//   3) en cuanto uno termina: si está Completado, anula ahí las versiones NO instaladas de la app y
//      comprueba la 2500; si da error, lo informa y no toca nada en ese entorno;
//   4) sigue con los que falten hasta que todos tengan resolución (máx. ~25 min).
// 'check' no sube ni anula: solo hace la rueda y dice qué anularía (para probar sin riesgo).
const upload = require('./t-upload.js');
const read2508 = require('./t-2508.js');
const read2500 = require('./t-2500.js');
const unpub = require('./t-unpub2.js');

module.exports = async (ctx, [app, name, ver, envList, mode]) => {
  const go = mode === 'go';
  const envs = envList.split(',').map(s => s.trim()).filter(Boolean);
  const log = [];
  const t0 = Date.now();
  const stamp = () => `${Math.round((Date.now() - t0) / 1000)}s`;

  if (go) {
    for (const env of envs) log.push(`[${stamp()}] subida ${env}: ${await upload(ctx, [env, app])}`);
  }

  const pending = new Set(envs);
  const result = {};
  while (pending.size && Date.now() - t0 < 25 * 60 * 1000) {
    for (const env of [...pending]) {
      const txt = await read2508(ctx, [env, 6]);
      const line = txt.split('\n').find(l => l.includes(name) && l.includes(' ' + ver + ' ')) || '';
      console.log(`[${stamp()}] 2508 ${env}: ${line.trim() || '(sin fila de ' + ver + ') ' + txt.slice(0, 160).replace(/\s+/g, ' ')}`);
      if (!line || /En curso|In progress|Programad|Scheduled/i.test(line)) continue; // todavía nada: siguiente entorno
      pending.delete(env);
      if (!/Completado|Completed/i.test(line)) { result[env] = 'ERROR en la instalación: ' + line.trim(); log.push(`[${stamp()}] ${env}: ${result[env]}`); continue; }
      // Completado: anular las versiones no instaladas de esta app
      const list = await read2500(ctx, [env, name]);
      const old = list.rows.filter(r => r.includes('| ' + name + ' |') && !r.includes('| ' + ver + ' |'))
        .map(r => r.split(' | ')).map(c => c[3]).filter(Boolean);
      for (const v of old) log.push(`[${stamp()}] ${env}: anular ${v} → ${JSON.stringify((await unpub(ctx, [env, name, v, go ? 'go' : ''])).msg)}`);
      const fin = await read2500(ctx, [env, name]);
      result[env] = fin.rows.filter(r => r.includes('| ' + name + ' |'));
      log.push(`[${stamp()}] ${env}: Completado; publicadas ahora: ${JSON.stringify(result[env])}`);
    }
  }
  for (const env of pending) result[env] = 'SIN RESOLUCIÓN tras 25 min: revisar la 2508';
  return { log, result };
};
