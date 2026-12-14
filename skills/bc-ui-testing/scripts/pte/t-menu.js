// args: <entorno> <nombre> <versión> -> abre el menú de la fila y lista opciones + captura (no pulsa nada)
const read2500 = require('./t-2500.js');
module.exports = async (ctx, [env, name, ver]) => {
  const { frame, sleep, page } = ctx;
  await read2500(ctx, [env, name]);
  const f = frame();
  const row = f.locator('[role=row]').filter({ hasText: ver }).first();
  const btns = await row.locator('button,[role=button]').evaluateAll(bs => bs.map(b => (b.getAttribute('aria-label') || b.title || b.innerText || '').trim()).filter(Boolean));
  const more = row.getByRole('button', { name: /Mostrar más opciones|More options/ }).first();
  const n = await more.count();
  if (n) { await more.click(); await sleep(1200); }
  const items = await f.locator('[role=menuitem],[role=menuitemradio]').evaluateAll(ms => ms.filter(m => m.offsetParent).map(m => `${m.innerText.trim()}${m.getAttribute('aria-disabled') === 'true' ? ' (deshab.)' : ''}`));
  await page.screenshot({ path: __dirname + '/menu.png' });
  await page.keyboard.press('Escape');
  return { rowButtons: btns, moreFound: n, items };
};
