// Chụp ảnh các trang seller bằng Edge/Chrome headless qua Chrome DevTools Protocol.
// Không cần cài gói: dùng fetch + WebSocket có sẵn của Node >= 22.
//
// Cách chạy (web dev ở :2001, API ở :3007 đang chạy):
//   $env:HS_SHOT_EMAIL='seller.test@hasaprint.local'; $env:HS_SHOT_PASSWORD='...'
//   node upgrate/tools/screenshot.mjs --out upgrate/redesign-shots/before
// --click "Supplier Catalog|css:table tbody button" : sau khi mở trang, bấm lần lượt (chữ của tab/nút, hoặc css:<selector>)
// --variants desktop-light : chỉ chụp các kích thước này
// Tuỳ chọn: --base http://localhost:2001  --api http://localhost:3007/api/v1  --only dashboard,orders  --extra home-decor=/catalog?category=<id>  --scroll 1
//           --browser "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith('--') ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []),
);
const BASE = args.base || 'http://localhost:2001';
const API = args.api || 'http://localhost:3007/api/v1';
const OUT = resolve(args.out || 'upgrate/redesign-shots/shots');
const ONLY = args.only ? args.only.split(',') : null;
const BROWSERS = [
  args.browser,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);
const PORT = 9333;

// name, path (hoặc from + pick: mở trang `from` rồi lấy href của phần tử `pick`), auth=false: chụp khi chưa đăng nhập
const PAGES = [
  { name: 'login', path: '/login', auth: false },
  { name: 'register', path: '/register', auth: false },
  { name: 'register-verify', path: '/register?verify=seller%40example.com', auth: false },
  { name: 'dashboard', path: '/dashboard' },
  { name: 'orders', path: '/orders/list' },
  { name: 'order-import', path: '/orders/import' },
  { name: 'catalog', path: '/catalog' },
  { name: 'product-detail', from: '/catalog', pick: 'a[href^="/product/"]' },
  { name: 'topup', path: '/topup' },
  { name: 'notifications', path: '/notifications' },
  { name: 'account', path: '/account' },
  { name: 'about', path: '/about-us' },
  { name: 'about-guest', path: '/about-us#how-it-works', auth: false },
  { name: 'catalog-guest', path: '/catalog', auth: false },
  { name: 'product-detail-guest', from: '/catalog', pick: 'a[href^="/product/"]', auth: false },
  { name: 'developers', path: '/developers' },
];
// --extra ten=/duong-dan?query,ten2=/khac : chụp thêm trang tuỳ ý (cần đăng nhập)
(args.extra || '').split(',').filter(Boolean).forEach((item) => {
  const at = item.indexOf('=');
  PAGES.push({ name: item.slice(0, at), path: item.slice(at + 1) });
});
const VARIANTS = [
  { key: 'desktop-light', width: 1440, height: 900, mobile: false, theme: 'light' },
  { key: 'desktop-dark', width: 1440, height: 900, mobile: false, theme: 'dark' },
  { key: 'mobile-light', width: 375, height: 812, mobile: true, theme: 'light' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login() {
  const email = process.env.HS_SHOT_EMAIL;
  const password = process.env.HS_SHOT_PASSWORD;
  if (!email || !password) throw new Error('Thiếu HS_SHOT_EMAIL / HS_SHOT_PASSWORD');
  const r = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, recaptchaToken: '' }),
  });
  if (!r.ok) throw new Error(`Login lỗi ${r.status}: ${await r.text()}`);
  const data = await r.json();
  return data.data ?? data;
}

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve: ok, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : ok(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      listeners.get(msg.method).forEach((fn) => fn(msg.params));
    }
  };
  const send = (method, params = {}) =>
    new Promise((ok, reject) => {
      id += 1;
      pending.set(id, { resolve: ok, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const once = (method, timeout = 20000) =>
    new Promise((ok) => {
      const t = setTimeout(() => ok(null), timeout);
      const fn = (p) => {
        clearTimeout(t);
        listeners.set(method, (listeners.get(method) || []).filter((f) => f !== fn));
        ok(p);
      };
      listeners.set(method, [...(listeners.get(method) || []), fn]);
    });
  return new Promise((ok, reject) => {
    ws.onopen = () => ok({ send, once, close: () => ws.close() });
    ws.onerror = reject;
  });
}

async function main() {
  const exe = BROWSERS.find((b) => existsSync(b));
  if (!exe) throw new Error('Không tìm thấy Edge/Chrome');
  const profileDir = mkdtempSync(join(tmpdir(), 'hs-shot-'));
  const browser = spawn(exe, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank',
  ], { stdio: 'ignore' });

  try {
    let target;
    for (let i = 0; i < 40 && !target; i++) {
      await sleep(250);
      try {
        const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        target = list.find((t) => t.type === 'page');
      } catch { /* chưa lên */ }
    }
    if (!target) throw new Error('Trình duyệt không mở cổng DevTools');
    const page = await cdp(target.webSocketDebuggerUrl);
    await page.send('Page.enable');
    await page.send('Runtime.enable');

    const auth = await login();
    const authState = JSON.stringify({
      state: { token: auth.accessToken, tokenExpiredAt: Date.now() + 23 * 3600 * 1000, profile: auth.user, loading: false, impersonator: null },
      version: 0,
    });

    const evaluate = async (expression) =>
      (await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
    const go = async (path) => {
      const loaded = page.once('Page.loadEventFired');
      await page.send('Page.navigate', { url: BASE + path });
      await loaded;
      await sleep(3000); // chờ API + hiệu ứng chuyển trang
    };
    const findHref = (selector) =>
      evaluate(`(document.querySelector(${JSON.stringify(selector)})||{}).getAttribute?.('href') || ''`);

    // mở origin một lần để ghi được localStorage
    await go('/login');
    mkdirSync(OUT, { recursive: true });
    const report = [];
    const log = (line) => { report.push(line); console.log(line); };

    const clickSteps = (args.click || '').split('|').filter(Boolean);
    const clickOne = (step) =>
      evaluate(`(() => {
        const step = ${JSON.stringify(step)};
        const el = step.startsWith('css:')
          ? document.querySelector(step.slice(4))
          : [...document.querySelectorAll('[role=tab],button,a')].find((n) => n.textContent.trim() === step);
        if (!el) return false;
        // Radix (Tabs, Select...) mở bằng pointerdown/mousedown, không phải click
        for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
          const Ev = type.startsWith('pointer') ? PointerEvent : MouseEvent;
          el.dispatchEvent(new Ev(type, { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
        }
        el.click();
        return true;
      })()`);

    for (const v of VARIANTS.filter((item) => !args.variants || args.variants.split(',').includes(item.key))) {
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.mobile,
      });
      for (const p of PAGES) {
        if (ONLY && !ONLY.includes(p.name)) continue;
        const themeJson = JSON.stringify({ state: { mode: v.theme }, version: 0 });
        await evaluate(`localStorage.setItem('hasaprint-theme', ${JSON.stringify(themeJson)});
          ${p.auth === false ? "localStorage.removeItem('auth-store')" : `localStorage.setItem('auth-store', ${JSON.stringify(authState)})`}; true`);

        let path = p.path;
        if (p.from) {
          await go(p.from);
          path = await findHref(p.pick);
          if (!path) { await sleep(4000); path = await findHref(p.pick); } // trang tải chậm: thử lại một lần
          if (!path) { log(`${v.key}/${p.name}: không tìm thấy link (${p.pick})`); continue; }
        }
        await go(path);
        for (const step of clickSteps) {
          if (!(await clickOne(step))) log(`${v.key}/${p.name}: không bấm được "${step}"`);
          await sleep(2500);
        }
        if (args.scroll) {
          // --scroll 1: cuộn hết trang để kích hoạt hiệu ứng "hiện khi cuộn tới" rồi về đầu trang
          await evaluate(`(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); return true; })()`);
          await sleep(2500);
        }
        const finalUrl = await evaluate('location.pathname');
        const { cssContentSize } = await page.send('Page.getLayoutMetrics');
        const fullHeight = Math.min(Math.ceil(cssContentSize?.height || v.height), 12000);
        const shot = await page.send('Page.captureScreenshot', {
          format: 'png', captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: v.width, height: Math.max(fullHeight, v.height), scale: 1 },
        });
        const file = join(OUT, `${p.name}--${v.key}.png`);
        writeFileSync(file, Buffer.from(shot.data, 'base64'));
        log(`${v.key}/${p.name}: ${finalUrl} -> ${file}`);
      }
    }
    writeFileSync(join(OUT, 'index.txt'), report.join('\n') + '\n');
    page.close();
  } finally {
    browser.kill();
    await sleep(500);
    try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* trình duyệt còn giữ file */ }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
