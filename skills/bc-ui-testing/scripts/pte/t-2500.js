// args: <entorno> [filtroNombre]  -> 2500 en vista Lista con versión, instalada y publicada como
module.exports = async ({ go, waitFrameText, frame, sleep, page, BASE }, [env, name]) => {
  const flt = encodeURIComponent(`'Name' IS '${name || 'Actio*|*Test*|*Mock*|Library*|Quality*|Any'}'`);
  await go(`${BASE}/${env}?page=2500&filter=${flt}`);
  await waitFrameText(/Gestión de extensiones|Extension Management/, 60000);
  await sleep(2500);
  let f = frame();
  const isList = async () => (await f.locator('[role=columnheader]').count()) > 0;
  if (!(await isList())) {
    // menú Diseño -> Lista
    const btn = f.getByRole('menuitem', { name: /Diseño|Layout/ }).first();
    if (await btn.count()) {
      await btn.click(); await sleep(800);
      const opt = f.locator('[role=menuitemradio]', { hasText: /^Lista$|^List$/ }).first();
      await opt.click().catch(async () => { await f.getByText('Lista', { exact: true }).first().click(); });
      await sleep(2500);
    }
  }
  f = frame();
  return await f.evaluate(() => {
    const hdr = [...document.querySelectorAll('[role=columnheader]')].map(h => h.innerText.trim());
    const rows = [...document.querySelectorAll('[role=row]')].slice(1).map(r => [...r.querySelectorAll('[role=gridcell],[role=rowheader],td')].map(c => {
      const cb = c.querySelector('[role=checkbox],input[type=checkbox]');
      if (cb) return (cb.getAttribute('aria-checked') || String(cb.checked)) === 'true' ? 'SI' : 'NO';
      return c.innerText.trim();
    }).filter(x => x !== '').join(' | ')).filter(Boolean);
    return { hdr: hdr.filter(Boolean).join(' | '), rows };
  });
};
