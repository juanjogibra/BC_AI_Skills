// Uso: node bc.js <tarea.js> [args...]  -> la tarea exporta async (ctx, args) => resultado
const path = require('path');
const fs = require('fs');
function findPlaywrightCore() {
  if (process.env.PLAYWRIGHT_CORE) return process.env.PLAYWRIGHT_CORE;
  try { return require.resolve('playwright-core'); } catch (e) {}
  const cache = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx');
  for (const d of (fs.existsSync(cache) ? fs.readdirSync(cache) : [])) {
    const p = path.join(cache, d, 'node_modules', 'playwright-core');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No encuentro playwright-core: npx -y @playwright/mcp@latest --help o PLAYWRIGHT_CORE=<ruta>');
}
const { chromium } = require(findPlaywrightCore());
const TENANT = process.env.BC_TENANT; if (!TENANT) { console.log('Falta BC_TENANT'); process.exit(1); }
const BASE = `https://businesscentral.dynamics.com/${TENANT}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:' + (process.env.BC_PORT || '9222'));
  const ctx0 = browser.contexts()[0];
  // BC_NEWWINDOW=1: cada proceso trabaja en su propia ventana (permite lanzar varios entornos a la vez
  // sin pisarse la pestaña) y la cierra al terminar. Ventana, no pestaña: una pestaña en segundo plano
  // queda 'hidden' y los clics se cuelgan; las ventanas se pintan gracias a --disable-backgrounding-occluded-windows.
  let page, ownPage = false;
  if (process.env.BC_NEWWINDOW) {
    const cdp = await browser.newBrowserCDPSession();
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', newWindow: true });
    // Localizar MI ventana por targetId (con varios procesos a la vez, el evento 'page' trae también las ajenas)
    for (let i = 0; i < 80 && !page; i++) {
      for (const p of ctx0.pages()) {
        try {
          const s = await ctx0.newCDPSession(p);
          const { targetInfo } = await s.send('Target.getTargetInfo');
          await s.detach();
          if (targetInfo.targetId === targetId) { page = p; break; }
        } catch (e) {}
      }
      if (!page) await sleep(250);
    }
    if (!page) { console.log('ERROR: no encuentro la ventana nueva'); process.exit(1); }
    ownPage = true;
  } else {
    page = ctx0.pages().find(p => /businesscentral|microsoftonline/.test(p.url())) || ctx0.pages()[0];
  }
  const frame = () => page.frames().find(f => f !== page.mainFrame() && /businesscentral/.test(f.url()));
  async function go(url) {
    await page.evaluate(() => { window.onbeforeunload = null; }).catch(() => {});
    page.once('dialog', d => d.accept().catch(() => {}));
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  }
  async function waitFrameText(re, ms = 45000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const f = frame();
      if (f) {
        const txt = await f.evaluate(() => document.body ? document.body.innerText : '').catch(() => '');
        if (re.test(txt)) return txt;
      }
      await sleep(800);
    }
    const f = frame();
    return f ? await f.evaluate(() => document.body.innerText).catch(() => '') : '';
  }
  // Espera a que la cuadrícula de BC tenga filas de DATOS con texto (lista en ~4-8 s). No esperar por el título:
  // un título mal escrito (p. ej. 'Gestión' en vez de 'Administración de extensiones') agota el timeout entero.
  // Ojo: BC pinta primero cabecera + una fila vacía y los datos llegan segundos después: contar solo filas con texto.
  async function waitGrid(minDataRows = 1, ms = 25000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const f = frame();
      const n = f ? await f.evaluate(() => [...document.querySelectorAll('[role=row]')].slice(1)
        .filter(r => r.innerText.trim()).length).catch(() => 0) : 0;
      if (n >= minDataRows) return true;
      await sleep(250);
    }
    return false;
  }
  const ctx = { page, frame, go, waitFrameText, waitGrid, sleep, BASE, TENANT };
  const task = require(path.resolve(process.argv[2]));
  try {
    const r = await task(ctx, process.argv.slice(3));
    if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
  } catch (e) { console.log('ERROR: ' + e.message); }
  if (ownPage) await page.close().catch(() => {});
  process.exit(0); // no cerrar el navegador: solo se desconecta CDP al salir
})();

