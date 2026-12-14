// args: <entorno> <reportId> <nombre diseño> <docx>  -> 9660: fila → «Mostrar el resto» → «Reemplazar diseño» → Sí → selector de archivo
module.exports = async ({ go, waitFrameText, frame, sleep, page, BASE }, [env, rep, name, file]) => {
  await go(`${BASE}/${env}?page=9660&filter=%27Report%20Layout%20List%27.%27Report%20ID%27%20IS%20%27${rep}%27`);
  await waitFrameText(/Diseños de informe|Report Layouts/, 60000);
  let f, row;
  for (let i = 0; i < 30; i++) { f = frame(); row = f.locator('tbody tr').filter({ hasText: name }); if (await row.count()) break; await sleep(1000); }
  if (!(await row.count())) return 'NO FILA';
  await row.first().locator('td').filter({ hasText: /^(Word|RDLC|Excel)$/ }).first().click();
  await sleep(1200);
  const sel = await f.evaluate(() => { const r = document.querySelector('tbody tr[aria-selected="true"], tbody tr.thm-bgcolor-selected'); return r ? r.innerText.replace(/\s+/g,' ').slice(0,120) : '?'; });
  const labels = await f.evaluate(() => [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).filter(a => /eemplaz|Replace|Exportar|Importar/i.test(a)));
  await f.evaluate(() => { const b = document.querySelector('[aria-label="Mostrar el resto"]'); if (b) (b.closest('button') || b).click(); });
  await sleep(1500);
  const repl = f.getByRole('menuitem', { name: 'Reemplazar diseño', exact: true });
  if (!(await repl.count())) return { msg: 'sin Reemplazar diseño', sel, labels };
  await repl.first().click();
  await sleep(1500);
  const dlg = await f.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(d => d.innerText.replace(/\s+/g, ' ').slice(0, 400)));
  const fcP = page.waitForEvent('filechooser', { timeout: 20000 }).catch(() => null);
  const yes = f.locator('[role=dialog]').getByRole('button', { name: 'Sí', exact: true });
  if (await yes.count()) await yes.first().click();
  await sleep(1500);
  let fc = await Promise.race([fcP, sleep(4000).then(() => null)]);
  if (!fc) {
    const drop = f.getByText(/Coloque un archivo/);
    if (await drop.count()) { const p2 = page.waitForEvent('filechooser', { timeout: 15000 }); await drop.first().click(); fc = await p2; }
  }
  if (!fc) return { msg: 'sin selector de archivo', sel, dlg };
  await fc.setFiles(file);
  await sleep(6000);
  const dlg2 = await f.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(d => d.innerText.replace(/\s+/g, ' ').slice(0, 800)));
  const rows = await f.locator('tbody tr').evaluateAll(rs => rs.map(r => r.innerText.replace(/\s+/g, ' ').trim()));
  return { sel, dlg, dlg2, rows };
};
