// args: <entorno> <ruta .app>  -> sube por 2507 (Versión actual, Agregar) y pulsa Implementar
const fs = require('fs');
module.exports = async ({ go, waitFrameText, frame, sleep, page, BASE }, [env, app]) => {
  if (!fs.existsSync(app)) return 'NO EXISTE ' + app;
  await go(`${BASE}/${env}?page=2507`);
  await waitFrameText(/Carga e implementación|Upload and Deploy/, 60000);
  await sleep(2000);
  let f = frame();
  const hide = f.getByRole('button', { name: 'Ocultar información sobre herramientas' });
  if (await hide.count()) await hide.first().click().catch(() => {});
  await f.getByRole('button', { name: /Revisar o actualizar el valor de Seleccionar archivo \.app/ }).first().click();
  // diálogo de carga
  for (let i = 0; i < 30; i++) {
    if (await f.locator('input[type=file]').count()) break;
    if (await f.getByText('Coloque un archivo para cargar o haga clic aquí para examinar').count()) break;
    await sleep(500);
  }
  if (await f.locator('input[type=file]').count()) {
    await f.locator('input[type=file]').first().setInputFiles(app);
  } else {
    const fc = page.waitForEvent('filechooser', { timeout: 15000 });
    await f.getByText('Coloque un archivo para cargar o haga clic aquí para examinar').first().click();
    (await fc).setFiles(app);
  }
  // esperar a que el nombre del fichero aparezca en el campo
  const base = require('path').basename(app);
  let ok = false;
  for (let i = 0; i < 40; i++) {
    const v = await f.evaluate(b => [...document.querySelectorAll('input')].some(x => (x.value || '').includes(b)) || document.body.innerText.includes(b), base);
    if (v) { ok = true; break; }
    await sleep(500);
  }
  if (!ok) return 'FICHERO NO CARGADO en ' + env;
  const cb = f.getByRole('checkbox', { name: /Al implementar esta extensión/ }).first();
  if (await cb.count()) { if ((await cb.getAttribute('aria-checked')) !== 'true') await cb.click(); }
  else {
    const sw = f.locator('[aria-label*="Al implementar esta extensión"]').first();
    await sw.click();
  }
  await sleep(600);
  const imp = f.getByRole('dialog').getByRole('button', { name: 'Implementar', exact: true });
  const btn = (await imp.count()) ? imp.first() : f.getByRole('button', { name: 'Implementar', exact: true }).first();
  await btn.click();
  const txt = await waitFrameText(/en curso|in progress|error|Error/i, 60000);
  const m = txt.match(/[^\n]*(en curso|in progress|error)[^\n]*/i);
  return `${env}: ${m ? m[0] : txt.slice(0, 400)}`;
};
