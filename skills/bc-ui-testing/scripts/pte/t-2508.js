// args: <entorno> [n]  -> primeras n filas de la 2508
module.exports = async ({ go, waitGrid, frame, sleep, BASE }, [env, n]) => {
  await go(`${BASE}/${env}?page=2508`);
  await waitGrid();
  const rows = await frame().evaluate(() => [...document.querySelectorAll('[role=row]')].slice(1).map(r => r.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean));
  return `${env}:\n  ` + rows.slice(0, +(n || 4)).join('\n  ');
};
