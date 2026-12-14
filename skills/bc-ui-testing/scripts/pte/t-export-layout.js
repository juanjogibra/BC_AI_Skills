// args: <entorno> <reportId> <nombre diseño> <destino.docx>  -> 9660: selecciona la fila del diseño y lo exporta (copia la descarga más reciente)
module.exports = async ({ go, waitFrameText, frame, sleep, page, BASE }, [env, rep, name, dest]) => {
  await go(`${BASE}/${env}?page=9660&filter=%27Report%20Layout%20List%27.%27Report%20ID%27%20IS%20%27${rep}%27`);
  await waitFrameText(/Diseños de informe|Report Layouts/, 60000);
  let f, row;
  for (let i = 0; i < 30; i++) { f = frame(); row = f.locator('tbody tr').filter({ hasText: name }); if (await row.count()) break; await sleep(1000); }
  if (!(await row.count())) return 'NO FILA ' + name;
  const rowsTxt = await f.locator('tbody tr').evaluateAll(rs => rs.map(r => r.innerText.replace(/\s+/g, ' ').trim()));
  await row.first().locator('td').filter({ hasText: /^(Word|RDLC|Excel)$/ }).first().click();
  await sleep(1000);
  const cdp = await page.context().browser().newBrowserCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'default', eventsEnabled: true });
  let done = null;
  cdp.on('Browser.downloadWillBegin', e => { done = done || { name: e.suggestedFilename }; });
  cdp.on('Browser.downloadProgress', e => { if (e.state === 'completed') done = Object.assign(done || {}, { ok: true }); });
  const clicked = await f.evaluate(() => { const b = document.querySelector('[aria-label="Exportar diseño"]'); if (!b) return false; (b.closest('button') || b).click(); return true; });
  if (!clicked) return 'SIN BOTON Exportar diseño. Filas: ' + JSON.stringify(rowsTxt);
  for (let i = 0; i < 40 && !(done && done.ok); i++) await sleep(500);
  if (!(done && done.ok)) return 'SIN DESCARGA ' + JSON.stringify(done) + ' filas ' + JSON.stringify(rowsTxt);
  const fs = require('fs'), path = require('path');
  // Chrome añade " (1)" si el nombre ya existe: coger el fichero más reciente, no el nombre sugerido
  const dl = path.join(process.env.USERPROFILE, 'Downloads');
  const src = fs.readdirSync(dl).map(n => path.join(dl, n)).filter(x => fs.statSync(x).isFile()).sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs)[0];
  fs.copyFileSync(src, dest);
  return { env, file: done.name, dest, rows: rowsTxt };
};
