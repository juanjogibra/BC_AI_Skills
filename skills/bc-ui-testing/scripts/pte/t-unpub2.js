const read2500 = require('./t-2500.js');
module.exports = async (ctx, [env, name, ver, doIt]) => {
  const { frame, sleep, page } = ctx;
  await read2500(ctx, [env, name]);
  const fr = page.frames().find(x => x.locator) && page.frames();
  for (const f of fr) {
    const info = await f.evaluate((ver) => {
      const out = [];
      document.querySelectorAll('tbody tr').forEach((tr, i) => {
        const tds = tr.querySelectorAll('td');
        if (tds.length < 9) return;
        const v = tds[7].innerText.trim();
        const c = tds[8].querySelector('[role=checkbox],input[type=checkbox]');
        const chk = c ? (c.getAttribute('aria-checked') || String(c.checked)) : '?';
        out.push({ i, v, chk, td8: tds[8].innerText.trim() });
      });
      return out;
    }, ver).catch(() => []);
    if (!info.length) continue;
    const row = info.find(r => r.v === ver);
    if (!row) return { msg: 'no aparece ' + ver, info };
    if (row.chk !== 'false') return { msg: 'ABORTO: instalada? ', info };
    if (doIt !== 'go') return { msg: 'OK para anular', info };
    await f.locator('tbody tr').nth(row.i).locator('td').nth(7).click();
    await sleep(800);
    await f.getByRole('menuitem', { name: 'Administrar' }).first().click();
    await sleep(800);
    await f.getByRole('menuitem', { name: /Anular publicación/ }).first().click();
    await sleep(5000);
    const after = await read2500(ctx, [env, name]);
    return { msg: 'anulada', after: after.rows };
  }
  return { msg: 'sin filas' };
};
