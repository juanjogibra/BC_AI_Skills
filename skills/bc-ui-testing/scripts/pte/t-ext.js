// args: <entorno>  -> versiones de Actio Reporting / Phys Invt Lot / test libs en 2500 (vista lista vía filtro) y últimas filas de 2508
module.exports = async ({ go, waitFrameText, frame, BASE }, [env]) => {
  const out = { env };
  // 2504 = ficha/lista de detalles; usamos 2500 filtrada por editor y por nombre
  const flt = encodeURIComponent(`'Name' IS 'Actio Reporting|Actio Phys Invt Lot|Actio Phys Invt Lot Test|Quality Management|Library Assert|Permissions Mock|Application Test Library|Tests-TestLibraries|Test Runner'`);
  await go(`${BASE}/${env}?page=2500&filter=${flt}`);
  let t = await waitFrameText(/Gestión de extensiones|Extension Management/, 60000);
  await new Promise(r => setTimeout(r, 2500));
  const f = frame();
  out.p2500 = f ? await f.evaluate(() => {
    const rows = [...document.querySelectorAll('[role=row], .ms-nav-tile, [class*="tile"]')].map(r => r.innerText.replace(/\s*\n\s*/g, ' | ').trim()).filter(Boolean);
    return rows.length ? [...new Set(rows)].slice(0, 40) : document.body.innerText.slice(0, 3000);
  }).catch(e => 'ERR ' + e.message) : 'sin frame: ' + t.slice(0, 500);
  await go(`${BASE}/${env}?page=2508`);
  await waitFrameText(/Estado de instalación|Deployment Status/, 60000);
  await new Promise(r => setTimeout(r, 2500));
  const g = frame();
  out.p2508 = g ? await g.evaluate(() => [...document.querySelectorAll('[role=row]')].map(r => r.innerText.replace(/\s*\n\s*/g, ' | ').trim()).filter(Boolean).slice(0, 25)).catch(e => 'ERR ' + e.message) : 'sin frame';
  return out;
};
