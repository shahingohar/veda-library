#!/usr/bin/env node
/**
 * Veda Library — Zero-Dependency Headless Chrome Playtest Runner
 *
 * Launches a local HTTP server for veda-library/, renders each game inside a
 * sandboxed iframe harness (<iframe sandbox="allow-scripts">), and drives
 * headless Chrome over CDP using Node 22's built-in WebSocket to assert:
 *   - 0 console errors & 0 uncaught page exceptions
 *   - 0 horizontal overflow (scrollWidth <= clientWidth + 2) at 360x780 & 768x1024
 *   - VEDA_ACTIVITY_READY and VEDA_ACTIVITY_START emitted via postMessage
 *   - 0 failed network requests & 0 external URL requests
 *
 * Usage:
 *   node scripts/playtest.mjs
 *   node scripts/playtest.mjs --item=math/balance-scale-mass-game
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const VIEWPORTS = [
  { name: 'mobile', width: 360, height: 780, mobile: true },
  { name: 'tablet', width: 768, height: 1024, mobile: false },
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function parseArgs(argv) {
  const items = [];
  let chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome';
  let timeoutMs = 12000;

  for (const arg of argv) {
    if (arg.startsWith('--item=')) {
      const val = arg.slice('--item='.length).trim();
      if (val) items.push(val);
    } else if (arg.startsWith('--chrome=')) {
      chromePath = arg.slice('--chrome='.length).trim();
    } else if (arg.startsWith('--timeout=')) {
      const n = Number(arg.slice('--timeout='.length));
      if (Number.isFinite(n) && n > 1000) timeoutMs = n;
    }
  }
  return { items, chromePath, timeoutMs };
}

async function discoverGameItems() {
  const itemsDir = path.join(ROOT, 'items');
  const found = [];
  const subjects = (await fs.readdir(itemsDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const subject of subjects) {
    const subjDir = path.join(itemsDir, subject);
    const slugs = (await fs.readdir(subjDir, { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const slug of slugs) {
      const metaPath = path.join(subjDir, slug, 'meta.json');
      try {
        const meta = JSON.parse(await fs.readFile(metaPath, 'utf8'));
        if (meta.type === 'game') {
          found.push(`${subject}/${slug}`);
        }
      } catch {
        // Ignore malformed or missing meta; validate.mjs catches those.
      }
    }
  }
  return found;
}

function buildHarnessHtml(itemId, seed) {
  const safeItem = itemId.replace(/[^a-z0-9/_-]/gi, '');
  const safeSeed = String(seed).replace(/[^0-9]/g, '') || '12345';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Playtest Harness — ${safeItem}</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #fff; }
    iframe { display: block; width: 100%; height: 100%; border: 0; }
  </style>
</head>
<body>
  <iframe
    id="game-frame"
    sandbox="allow-scripts"
    referrerpolicy="no-referrer"
    src="/items/${safeItem}/index.html?seed=${safeSeed}"
  ></iframe>
  <script>
    window.__VEDA_MESSAGES = [];
    window.addEventListener('message', (event) => {
      const data = event && event.data;
      if (!data || data.source !== 'veda-library') return;
      window.__VEDA_MESSAGES.push({
        type: data.type,
        itemId: data.itemId,
        payload: data.payload,
        timestamp: data.timestamp,
      });
    });
  </script>
</body>
</html>`;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url || '/', 'http://127.0.0.1');
        if (url.pathname === '/__playtest_harness.html') {
          const item = url.searchParams.get('item') || '';
          const seed = url.searchParams.get('seed') || '12345';
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(buildHarnessHtml(item, seed));
          return;
        }

        if (url.pathname === '/favicon.ico') {
          res.writeHead(204);
          res.end();
          return;
        }

        const relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '');
        const fullPath = path.resolve(ROOT, relPath);
        if (!fullPath.startsWith(ROOT)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        let target = fullPath;
        const stat = await fs.stat(target).catch(() => null);
        if (!stat) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        if (stat.isDirectory()) {
          target = path.join(target, 'index.html');
        }

        const data = await fs.readFile(target);
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(data);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function launchChrome(chromePath) {
  if (!existsSync(chromePath)) {
    throw new Error(`Chrome binary not found at ${chromePath}`);
  }
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'veda-playtest-'));
  const proc = spawn(
    chromePath,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--disable-background-networking',
      '--disable-sync',
      '--no-first-run',
      '--mute-audio',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools WS URL. stderr:\n${stderrBuf}`));
    }, 10000);

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });

    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early with code ${code}. stderr:\n${stderrBuf}`));
    });
  });

  const cleanup = async () => {
    try {
      proc.kill('SIGTERM');
    } catch {
      // Ignore.
    }
    await new Promise((r) => setTimeout(r, 150));
    try {
      proc.kill('SIGKILL');
    } catch {
      // Ignore.
    }
    await fs.rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  };

  return { proc, wsUrl, cleanup };
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = [];

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`${entry.method}: ${msg.error.message}`));
          } else {
            entry.resolve(msg.result);
          }
        }
      } else if (msg.method) {
        for (const fn of this.listeners) {
          try {
            fn(msg);
          } catch {
            // Keep dispatch resilient.
          }
        }
      }
    });
  }

  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', (e) => reject(new Error(`CDP WS error: ${e.message || 'failed'}`)), {
        once: true,
      });
    });
    return new CdpClient(ws);
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }

  onEvent(fn) {
    this.listeners.push(fn);
    return () => {
      const idx = this.listeners.indexOf(fn);
      if (idx >= 0) this.listeners.splice(idx, 1);
    };
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Ignore.
    }
  }
}

function isAllowedUrl(url, origin) {
  if (!url) return true;
  if (url === 'about:blank') return true;
  if (url.startsWith('data:') || url.startsWith('blob:')) return true;
  if (url.startsWith(`${origin}/`) || url === origin) return true;
  return false;
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function testGameViewport(cdp, origin, itemId, viewport, timeoutMs) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: pageSessionId } = await cdp.send('Target.attachToTarget', {
    targetId,
    flatten: true,
  });

  const errors = [];
  const externalUrls = new Set();
  const failedRequests = [];
  const requestUrlById = new Map();
  const childSessions = new Set();
  const contexts = []; // { sessionId, contextId, frameId, isDefault, origin }

  const unlisten = cdp.onEvent(async (msg) => {
    const sid = msg.sessionId;
    const isTracked = sid === pageSessionId || childSessions.has(sid);
    if (!isTracked) return;

    if (msg.method === 'Target.attachedToTarget') {
      const childSid = msg.params.sessionId;
      childSessions.add(childSid);
      try {
        await cdp.send('Runtime.enable', {}, childSid);
        await cdp.send('Log.enable', {}, childSid);
        await cdp.send('Network.enable', {}, childSid);
      } catch {
        // Target may already have closed.
      }
      return;
    }

    if (msg.method === 'Runtime.executionContextCreated') {
      const ctx = msg.params.context;
      contexts.push({
        sessionId: sid,
        contextId: ctx.id,
        frameId: ctx.auxData?.frameId || '',
        isDefault: Boolean(ctx.auxData?.isDefault),
        origin: ctx.origin || '',
      });
      return;
    }

    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      const text = d.exception?.description || d.text || 'Uncaught exception';
      errors.push(`pageerror: ${text}`);
      return;
    }

    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const text = (msg.params.args || [])
        .map((a) => a.value ?? a.description ?? '')
        .filter(Boolean)
        .join(' ');
      errors.push(`console.error: ${text || 'unknown error'}`);
      return;
    }

    if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
      errors.push(`log.error: ${msg.params.entry.text}`);
      return;
    }

    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request?.url || '';
      requestUrlById.set(`${sid}:${msg.params.requestId}`, url);
      if (!isAllowedUrl(url, origin)) {
        externalUrls.add(url);
      }
      return;
    }

    if (msg.method === 'Network.responseReceived') {
      const status = msg.params.response?.status || 0;
      const url = msg.params.response?.url || '';
      if (status >= 400 && !url.endsWith('/favicon.ico')) {
        failedRequests.push(`HTTP ${status}: ${url}`);
      }
      return;
    }

    if (msg.method === 'Network.loadingFailed') {
      if (msg.params.canceled) return;
      const url = requestUrlById.get(`${sid}:${msg.params.requestId}`) || '(unknown)';
      if (url.endsWith('/favicon.ico')) return;
      failedRequests.push(`${msg.params.errorText || 'load failed'}: ${url}`);
    }
  });

  try {
    await cdp.send('Page.enable', {}, pageSessionId);
    await cdp.send('Runtime.enable', {}, pageSessionId);
    await cdp.send('Log.enable', {}, pageSessionId);
    await cdp.send('Network.enable', {}, pageSessionId);
    await cdp.send(
      'Target.setAutoAttach',
      { autoAttach: true, waitForDebuggerOnStart: false, flatten: true },
      pageSessionId
    );

    await cdp.send(
      'Emulation.setDeviceMetricsOverride',
      {
        width: viewport.width,
        height: viewport.height,
        deviceScaleFactor: 2,
        mobile: viewport.mobile,
      },
      pageSessionId
    );

    const harnessUrl = `${origin}/__playtest_harness.html?item=${encodeURIComponent(
      itemId
    )}&seed=4242`;
    await cdp.send('Page.navigate', { url: harnessUrl }, pageSessionId);

    // Wait for VEDA_ACTIVITY_READY and VEDA_ACTIVITY_START (up to timeoutMs).
    const deadline = Date.now() + timeoutMs;
    let messages = [];
    while (Date.now() < deadline) {
      const evalRes = await cdp.send(
        'Runtime.evaluate',
        {
          expression: 'window.__VEDA_MESSAGES || []',
          returnByValue: true,
        },
        pageSessionId
      );
      messages = Array.isArray(evalRes.result?.value) ? evalRes.result.value : [];
      const types = new Set(messages.map((m) => m.type));
      if (types.has('VEDA_ACTIVITY_READY') && types.has('VEDA_ACTIVITY_START')) {
        // Give animations / layout 200ms to settle before measuring overflow.
        await sleep(200);
        break;
      }
      await sleep(120);
    }

    // Locate the sandboxed iframe's default execution context to measure overflow.
    const frameTree = await cdp.send('Page.getFrameTree', {}, pageSessionId);
    const mainFrameId = frameTree.frameTree.frame.id;
    const childFrames = frameTree.frameTree.childFrames || [];
    const gameFrame = childFrames.find((cf) =>
      (cf.frame?.url || '').includes(`/items/${itemId}/`)
    );
    const gameFrameId = gameFrame?.frame?.id || null;

    let iframeCtx = null;
    if (gameFrameId) {
      iframeCtx = contexts.find((c) => c.frameId === gameFrameId && c.isDefault) || null;
    }
    if (!iframeCtx) {
      // Fallback: pick any default context not belonging to the main frame.
      iframeCtx =
        contexts.find((c) => c.isDefault && c.frameId && c.frameId !== mainFrameId) ||
        contexts.find((c) => c.sessionId !== pageSessionId && c.isDefault) ||
        null;
    }

    let layout = null;
    if (iframeCtx) {
      const layoutEval = await cdp.send(
        'Runtime.evaluate',
        {
          contextId: iframeCtx.contextId,
          expression: `(() => {
            const docEl = document.documentElement;
            const body = document.body;
            const visibleHidden = Array.from(document.querySelectorAll('[hidden]'))
              .filter((el) => getComputedStyle(el).display !== 'none')
              .map((el) => el.id ? '#' + el.id : el.tagName.toLowerCase());
            return {
              scrollWidth: Math.max(docEl ? docEl.scrollWidth : 0, body ? body.scrollWidth : 0),
              clientWidth: docEl ? docEl.clientWidth : window.innerWidth,
              innerWidth: window.innerWidth,
              scrollHeight: docEl ? docEl.scrollHeight : 0,
              title: document.title,
              visibleHidden,
            };
          })()`,
          returnByValue: true,
        },
        iframeCtx.sessionId
      );
      layout = layoutEval.result?.value || null;
    }

    const checks = [];
    const msgTypes = new Set(messages.map((m) => m.type));

    if (!msgTypes.has('VEDA_ACTIVITY_READY')) {
      checks.push(`Missing VEDA_ACTIVITY_READY (saw: ${[...msgTypes].join(', ') || 'none'})`);
    }
    if (!msgTypes.has('VEDA_ACTIVITY_START')) {
      checks.push(`Missing VEDA_ACTIVITY_START (saw: ${[...msgTypes].join(', ') || 'none'})`);
    }
    const mismatched = messages.filter((m) => m.itemId !== itemId);
    if (mismatched.length > 0) {
      checks.push(
        `postMessage itemId mismatch: expected "${itemId}", got "${mismatched[0].itemId}"`
      );
    }

    if (!layout) {
      checks.push('Unable to inspect sandboxed iframe layout context');
    } else {
      if (layout.scrollWidth > layout.clientWidth + 2) {
        checks.push(
          `Horizontal overflow: scrollWidth=${layout.scrollWidth}px > clientWidth=${layout.clientWidth}px`
        );
      }
      if (Array.isArray(layout.visibleHidden) && layout.visibleHidden.length > 0) {
        checks.push(
          `[hidden] element(s) still visible (CSS display override): ${layout.visibleHidden.join(', ')}`
        );
      }
    }

    if (errors.length > 0) {
      checks.push(`Runtime/console errors (${errors.length}): ${errors.slice(0, 3).join(' | ')}`);
    }
    if (externalUrls.size > 0) {
      checks.push(`External URL requests forbidden: ${[...externalUrls].join(', ')}`);
    }
    if (failedRequests.length > 0) {
      checks.push(`Failed network requests: ${failedRequests.slice(0, 3).join(' | ')}`);
    }

    return {
      viewport: `${viewport.name} (${viewport.width}x${viewport.height})`,
      passed: checks.length === 0,
      checks,
      layout,
      events: [...msgTypes],
    };
  } finally {
    unlisten();
    await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
  }
}

async function main() {
  const { items: requestedItems, chromePath, timeoutMs } = parseArgs(process.argv.slice(2));
  const gameItems = requestedItems.length > 0 ? requestedItems : await discoverGameItems();

  if (gameItems.length === 0) {
    console.error('No game items found to playtest.');
    process.exit(1);
  }

  for (const itemId of gameItems) {
    const htmlPath = path.join(ROOT, 'items', itemId, 'index.html');
    if (!existsSync(htmlPath)) {
      console.error(`Item not found: items/${itemId}/index.html`);
      process.exit(1);
    }
  }

  const { server, port } = await startStaticServer();
  const origin = `http://127.0.0.1:${port}`;
  let chrome = null;
  let cdp = null;

  try {
    chrome = await launchChrome(chromePath);
    cdp = await CdpClient.connect(chrome.wsUrl);

    let totalFailures = 0;

    for (const itemId of gameItems) {
      let itemPassed = true;
      const details = [];

      for (const vp of VIEWPORTS) {
        const res = await testGameViewport(cdp, origin, itemId, vp, timeoutMs);
        if (!res.passed) {
          itemPassed = false;
          totalFailures++;
          details.push(`  FAIL [${res.viewport}]: ${res.checks.join('; ')}`);
        } else {
          const sw = res.layout ? `${res.layout.scrollWidth}/${res.layout.clientWidth}px` : '?';
          details.push(
            `  PASS [${res.viewport}] overflow=${sw} events=[${res.events.join(', ')}]`
          );
        }
      }

      console.log(`${itemPassed ? 'PASS' : 'FAIL'} ${itemId}`);
      for (const line of details) {
        console.log(line);
      }
    }

    if (totalFailures > 0) {
      console.error(`\nPlaytest failed with ${totalFailures} viewport failure(s).`);
      process.exitCode = 1;
    } else {
      console.log(
        `\nPlaytest passed: ${gameItems.length} game(s) verified across ${VIEWPORTS.length} viewports with 0 errors.`
      );
    }
  } finally {
    if (cdp) cdp.close();
    if (chrome) await chrome.cleanup();
    await new Promise((r) => server.close(r));
  }
}

main().catch((err) => {
  console.error('Playtest runner crashed:', err);
  process.exit(1);
});
