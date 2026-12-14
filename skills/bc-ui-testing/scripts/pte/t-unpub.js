// args: <entorno> <nombre app> <versión vieja> -> anula la publicación de esa versión si NO está instalada
const read2500 = require('./t-2500.js');
module.exports = async (ctx, [env, name, ver]) => {
  const { frame, sleep } = ctx;
  const before = await read2500(ctx, [env, name]);
  const f = frame();
  const rows = f.locator('[role=row]').filter({ hasText: ver });
  if (!(await rows.count())) return { env, msg: `No aparece ${name} ${ver} (ya retirada)`, rows: before.rows };
  const row = rows.first();
  const cbs = await row.locator('[role=checkbox],input[type=checkbox]').evaluateAll(cs => cs.map(c => c.getAttribute('aria-checked') || String(c.checked)));
  // la 2ª casilla de la fila es "Se ha instalado" (la 1ª es la selección)
  const installed = cbs.length >= 2 ? cbs[1] === 'true' : null;
  if (installed !== false) return { env, msg: `ABORTO: ${ver} parece instalada (${cbs})`, rows: before.rows };
  const more = row.getByRole('button', { name: /Mostrar más opciones|More options/ }).first();
  await more.click();
  await sleep(800);
  const items = f.locator('[role=menuitem]:visible').filter({ hasText: /^\s*(Anular publicación|Unpublish)\s*$/ });
  // el menú de la fila tiene "Desinstalar" deshabilitado: comprobar que es ese menú
  const unins = await f.locator('[role=menuitem]:visible').filter({ hasText: /^\s*Desinstalar\s*$/ }).first().getAttribute('aria-disabled').catch(() => null);
  if (unins !== 'true') return { env, msg: `ABORTO: el menú abierto no es el de una versión no instalada (Desinstalar aria-disabled=${unins})` };
  await items.first().click();
  await sleep(1500);
  // posible confirmación
  const yes = f.getByRole('dialog').getByRole('button', { name: /^(Sí|Yes|Aceptar|OK)$/ });
  if (await yes.count()) { await yes.first().click(); await sleep(1500); }
  await sleep(2000);
  const after = await read2500(ctx, [env, name]);
  return { env, msg: `Anulada ${name} ${ver}`, rows: after.rows };
};
