// Lee la tabla de entornos del Admin Center (sin iframe)
module.exports = async ({ page, go, sleep, BASE }) => {
  if (!/\/admin/.test(page.url())) await go(`${BASE}/admin`);
  for (let i = 0; i < 60; i++) {
    const txt = await page.evaluate(() => document.body.innerText).catch(() => '');
    if (/Production|Sandbox|Producci/i.test(txt) && /Preproduction|Development/i.test(txt)) {
      const rows = await page.evaluate(() => [...document.querySelectorAll('[role=row]')].map(r => r.innerText.replace(/\s*\n\s*/g, ' | ')));
      return rows.length ? rows : txt.slice(0, 4000);
    }
    await sleep(1000);
  }
  return 'NO CARGA: ' + (await page.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 1500);
};
