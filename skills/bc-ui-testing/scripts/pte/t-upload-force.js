// args: <entorno> <ruta .app> [go]  -> 2507 con "Forzar sincronización". Sin "go" solo prepara y devuelve el estado (no implementa).
const fs = require('fs');
module.exports = async ({ go, waitFrameText, frame, sleep, page, BASE }, [env, app, doIt]) => {
  if (!fs.existsSync(app)) return 'NO EXISTE ' + app;
  await go(`${BASE}/${env}?page=2507`);
  await waitFrameText(/Carga e implementación|Upload and Deploy/, 60000);
  await sleep(2500);
  let f = frame();
  const hide = f.getByRole('button', { name: 'Ocultar información sobre herramientas' });
  if (await hide.count()) await hide.first().click().catch(() => {});
  await f.getByRole('button', { name: /Revisar o actualizar el valor de Seleccionar archivo \.app/ }).first().click();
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
  const base = require('path').basename(app);
  let ok = false;
  for (let i = 0; i < 40; i++) {
    const v = await f.evaluate(b => [...document.querySelectorAll('input')].some(x => (x.value || '').includes(b)) || document.body.innerText.includes(b), base);
    if (v) { ok = true; break; }
    await sleep(500);
  }
  if (!ok) return 'FICHERO NO CARGADO en ' + env;
  await sleep(1000);

  // Modo de sincronización de esquema -> Forzar sincronización
  const info = await f.evaluate(() => [...document.querySelectorAll('select')].map((s, i) => ({ i, label: s.getAttribute('aria-label') || s.title || '', value: s.options[s.selectedIndex] ? s.options[s.selectedIndex].text : '', opts: [...s.options].map(o => o.text) })));
  const sel = info.find(s => s.opts.some(o => /Forzar|Force|Obligar/i.test(o)));
  let mode = 'NO ENCONTRADO';
  if (sel) {
    const optText = sel.opts.find(o => /Forzar|Force|Obligar/i.test(o));
    await f.locator('select').nth(sel.i).selectOption({ label: optText });
    await sleep(1500);
    const conf = f.locator('[role=dialog]').filter({ hasText: 'forzar la actualización del esquema' });
    if (await conf.count()) { await conf.getByRole('button', { name: 'Sí', exact: true }).click(); await sleep(1500); }
    mode = await f.locator('select').nth(sel.i).evaluate(s => s.options[s.selectedIndex].text);
  }
  const dlg = await f.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(d => d.innerText.replace(/\s+/g, ' ').slice(0, 600)));

  const cb = f.getByRole('checkbox', { name: /Al implementar esta extensión/ }).first();
  if (await cb.count()) { if ((await cb.getAttribute('aria-checked')) !== 'true') await cb.click(); }
  else await f.locator('[aria-label*="Al implementar esta extensión"]').first().click();
  await sleep(600);

  const state = `${env}: selects=${JSON.stringify(info)} | modo=${mode} | dialogos=${JSON.stringify(dlg)}`;
  if (doIt !== 'go') return 'PREPARADO (sin implementar) ' + state;
  if (!/Forzar|Force|Obligar/i.test(mode)) return 'ABORTADO: modo no es Forzar. ' + state;

  if ((await cb.getAttribute('aria-checked')) !== 'true') return 'ABORTADO: casilla privacidad sin marcar. ' + state;
  await f.getByRole('dialog').filter({ hasText: 'Carga e implementación' }).getByRole('button', { name: 'Implementar', exact: true }).click();
  await sleep(2000);
  const dlg2 = await f.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(d => d.innerText.replace(/\s+/g, ' ').slice(0, 600)));
  const txt = await waitFrameText(/en curso|in progress|error|Error/i, 60000);
  const m = txt.match(/[^\n]*(en curso|in progress|error)[^\n]*/i);
  return `${env}: modo=${mode} | tras Implementar dialogos=${JSON.stringify(dlg2)} | ${m ? m[0] : txt.slice(0, 400)}`;
};
