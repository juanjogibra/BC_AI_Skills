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
  const page = ctx0.pages().find(p => /businesscentral|microsoftonline/.test(p.url())) || ctx0.pages()[0];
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
  const ctx = { page, frame, go, waitFrameText, sleep, BASE, TENANT };
  const task = require(path.resolve(process.argv[2]));
  try {
    const r = await task(ctx, process.argv.slice(3));
    if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
  } catch (e) { console.log('ERROR: ' + e.message); }
  process.exit(0); // no cerrar el navegador: solo se desconecta CDP al salir
})();

