/**
 * test_gds_studio_e2e.cjs
 * =======================
 * Comprehensive Headless Chromium CDP End-to-End Verification for:
 * 1. Standalone GDS Studio (/studio/gds & /explore/studio/gds) + presets + Undo/Redo/Reset
 * 2. Real pointer click selection on GDSCanvas SVG + cursor readout + 3D Cross-Section tab
 * 3. Normal localStorage persistence across reload vs Explore sessionStorage isolation
 * 4. Kingdom 8 launchers: Explore catalog badge, Kingdom 8 page launcher, KingdomStudioCard,
 *    and /kingdom/gds/studio mounting the real studio instead of the simulated terminal
 * 5. All 5 GDS curriculum lessons (gds-1..gds-5) in Explore mode, including negative/rejection
 *    cases and interactively repairing all 8 seeded Capstone bugs in the embedded GDSStudioPage
 * 6. Normal mode gds-1..gds-5 through the UI: unlock order, rejected submissions earn nothing,
 *    XP and stars after validation, gds.mask_stream artifact, no replay XP, studio unlock
 * 7. Responsive check at 360, 390, 820 and 1440 px, zero console errors, zero external HTTP.
 */

'use strict';
const { spawn, execSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { resolveBrowserExecutable } = require('./browser_resolver.cjs');

const PORT = 4245;
const CDP_PORT = 9295;
const BASE_URL = `http://localhost:${PORT}`;

let previewProc = null;
let browserProc = null;
let ws = null;
let userDataDir = null;

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function assert(cond, msg) {
  if (!cond) throw new Error(`[GDS E2E ASSERTION FAILED] ${msg}`);
}

function pollHttp(url, timeoutMs = 25000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http.get(url, (res) => {
        if (res.statusCode === 200) resolve();
        else if (Date.now() - start > timeoutMs) reject(new Error('HTTP timeout'));
        else setTimeout(check, 250);
      }).on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error('HTTP connect timeout'));
        else setTimeout(check, 250);
      });
    };
    check();
  });
}

async function runE2E() {
  console.log('==================================================================');
  console.log('   PD PLAYGROUND — GDS STUDIO & KINGDOM 8 BROWSER E2E VERIFIER    ');
  console.log('==================================================================');

  const runtimeErrors = [];
  const externalRequests = [];

  try {
    console.log('[1/8] Building production bundle (`npm run build`)...');
    await new Promise((resolve, reject) => {
      const b = spawn('cmd', ['/c', 'npm', 'run', 'build'], {
        cwd: path.resolve(__dirname, '..'),
        stdio: 'inherit',
        env: { ...process.env, LOCAL_E2E: '1', VITE_BASE_PATH: '/' },
      });
      b.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`Build failed with code ${code}`))));
    });

    console.log('[2/8] Launching local Vite preview on port', PORT, '...');
    previewProc = spawn('cmd', ['/c', 'npx', 'vite', 'preview', '--port', String(PORT), '--strictPort'], {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'pipe',
    });
    await pollHttp(BASE_URL, 25000);

    const browserPath = resolveBrowserExecutable();
    userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-gds-e2e-'));
    browserProc = spawn(
      browserPath,
      [
        '--headless=new',
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${userDataDir}`,
        '--window-size=1440,900',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
      ],
      { stdio: 'pipe' }
    );

    const wsUrl = await new Promise((resolve, reject) => {
      const deadline = Date.now() + 15000;
      const pollCdp = () => {
        http.get(`http://127.0.0.1:${CDP_PORT}/json/list`, (res) => {
          let raw = '';
          res.on('data', (c) => (raw += c));
          res.on('end', () => {
            try {
              const list = JSON.parse(raw);
              const pageTarget = list.find((t) => t.type === 'page');
              if (pageTarget?.webSocketDebuggerUrl) resolve(pageTarget.webSocketDebuggerUrl);
              else if (Date.now() < deadline) setTimeout(pollCdp, 200);
              else reject(new Error('No CDP page target found'));
            } catch {
              if (Date.now() < deadline) setTimeout(pollCdp, 200);
              else reject(new Error('Invalid CDP list JSON'));
            }
          });
        }).on('error', () => {
          if (Date.now() < deadline) setTimeout(pollCdp, 200);
          else reject(new Error('CDP connect timeout'));
        });
      };
      pollCdp();
    });

    const WebSocketImpl = globalThis.WebSocket || require('ws');
    ws = new WebSocketImpl(wsUrl);
    await new Promise((res) => (ws.onopen = res));

    let msgId = 1;
    const pending = new Map();
    ws.onmessage = (evt) => {
      const data = JSON.parse(evt.data);
      if (data.id && pending.has(data.id)) {
        const p = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) p.reject(new Error(data.error.message));
        else p.resolve(data.result);
      }
      if (data.method === 'Runtime.exceptionThrown') {
        runtimeErrors.push(data.params?.exceptionDetails?.text || 'Uncaught exception');
      }
      if (data.method === 'Runtime.consoleAPICalled' && data.params?.type === 'error') {
        runtimeErrors.push(data.params.args?.map((a) => a.value || a.description).join(' ') || 'Console error');
      }
      if (data.method === 'Log.entryAdded' && data.params?.entry?.level === 'error') {
        const entryUrl = data.params.entry.url || '';
        if (!entryUrl.endsWith('/favicon.ico')) {
          runtimeErrors.push(`${data.params.entry.text} (${entryUrl || 'no-url'})`);
        }
      }
      if (data.method === 'Network.responseReceived' && data.params?.response?.status >= 400) {
        const respUrl = data.params.response.url || '';
        if (!respUrl.endsWith('/favicon.ico')) {
          runtimeErrors.push(`HTTP ${data.params.response.status}: ${respUrl}`);
        }
      }
      if (data.method === 'Network.requestWillBeSent') {
        const u = data.params?.request?.url || '';
        // The host page shell (index.html) loads its web fonts from Google Fonts; that is platform
        // chrome, not GDS behaviour. Every other off-origin request still fails the run.
        const platformFontHost = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u);
        if (u.startsWith('http') && !platformFontHost && !u.startsWith(`http://localhost:${PORT}`) && !u.startsWith(`http://127.0.0.1:${PORT}`)) {
          externalRequests.push(u);
        }
      }
    };

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = msgId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    await send('DOM.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Network.enable');

    const evalJs = async (expression) => {
      const res = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (res.exceptionDetails) {
        throw new Error(`evalJs Exception: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
      }
      return res.result?.value;
    };

    const nav = async (route) => {
      await send('Page.navigate', { url: `${BASE_URL}${route}` });
      await wait(750);
    };

    const setInputVal = async (sel, val, isSelect = false) => {
      await evalJs(`(() => {
        const el = document.querySelector(${JSON.stringify(sel)});
        if (!el) throw new Error('Selector missing: ' + ${JSON.stringify(sel)});
        const proto = ${isSelect ? 'window.HTMLSelectElement.prototype' : 'window.HTMLInputElement.prototype'};
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(String(val))});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      await wait(90);
    };

    // ─── [3/7] Standalone GDS Studio + Pointer Hit Test + Undo/Redo/Reload ────
    console.log('[3/8] Testing Standalone GDS Studio (/studio/gds)...');
    await nav('/studio/gds');
    await evalJs(`(() => { window.localStorage.clear(); window.sessionStorage.clear(); })()`);
    await nav('/studio/gds?preset=preset-cmos-inverter');
    await wait(500);

    const studioInit = await evalJs(`(() => ({
      hasStudio: Boolean(document.querySelector('[data-testid="gds-studio"]')),
      hasCanvas: Boolean(document.querySelector('[data-testid="gds-canvas"]')),
      hasVerify: Boolean(document.querySelector('[data-testid="gds-verification-panel"]')),
      bannerText: document.querySelector('[data-testid="gds-readiness-banner"]')?.textContent || '',
      polysCount: document.querySelectorAll('[data-testid="gds-canvas"] polygon').length,
      staUnavailable: document.body.textContent.includes('UNAVAILABLE'),
    }))()`);
    assert(studioInit.hasStudio && studioInit.hasCanvas && studioInit.hasVerify, 'Standalone GDS Studio panels missing');
    assert(studioInit.polysCount >= 10, `Expected CMOS Inverter polygons >= 10, got ${studioInit.polysCount}`);
    assert(studioInit.staUnavailable, 'Expected honest UNAVAILABLE status disclosure for STA/Extraction/IR-EM');

    // Real pointer mouse click on a rendered polygon in SVG canvas
    const polyBox = await evalJs(`(() => {
      const poly = document.querySelector('[data-testid="gds-canvas"] polygon[data-shape-id="INV_IN_M1"]')
        || document.querySelector('[data-testid="gds-canvas"] polygon');
      if (!poly) return null;
      const r = poly.getBoundingClientRect();
      return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) };
    })()`);
    assert(polyBox && polyBox.cx > 0, 'Polygon bounding rect invalid for real mouse click');
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: polyBox.cx, y: polyBox.cy });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: polyBox.cx, y: polyBox.cy, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: polyBox.cx, y: polyBox.cy, button: 'left', clickCount: 1 });
    await wait(250);

    const propsAfterClick = await evalJs(`(() => ({
      hasProps: Boolean(document.querySelector('[data-testid="gds-properties-panel"]')),
      cursorReadout: document.querySelector('[data-testid="gds-cursor-readout"]')?.textContent || '',
      propText: document.querySelector('[data-testid="gds-properties-panel"]')?.textContent || '',
    }))()`);
    assert(propsAfterClick.hasProps && propsAfterClick.propText.includes('Exact Area'), 'Real canvas click did not select polygon into Properties');

    // Edit coordinate, verify Undo/Redo, and verify Normal localStorage persistence across reload
    const hasX2 = await evalJs(`Boolean(document.querySelector('[data-testid="gds-edit-x2"]'))`);
    assert(hasX2, 'Expected editable rectangle for undo, redo and report checks');
    if (hasX2) {
      await setInputVal('[data-testid="gds-edit-x2"]', '1850');
      await wait(150);
      await evalJs(`(() => {
        const undo = Array.from(document.querySelectorAll('.gds-btn')).find(b => b.textContent.trim() === 'Undo');
        if (undo && !undo.disabled) undo.click();
      })()`);
      await wait(120);
      await evalJs(`(() => {
        const redo = Array.from(document.querySelectorAll('.gds-btn')).find(b => b.textContent.trim() === 'Redo');
        if (redo && !redo.disabled) redo.click();
      })()`);
      await wait(150);
      const stored = "localStorage.getItem('pdplayground_gds_studio_v1')";
      await evalJs("document.querySelector('.gds-sidebar-right .gds-tab-btn').click()");
      await wait(100);
      const beforeReport = await evalJs(stored);
      const trigger = "document.querySelector('[data-testid=gds-export-report-btn]')";
      await evalJs(trigger + '.click()');
      await wait(120);
      assert(await evalJs("!!document.activeElement.closest('dialog[open]')"), 'Report did not receive focus');
      for (const [key, modifiers] of [['z', 2], ['Delete', 0], ['Tab', 0]]) {
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key, modifiers });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key, modifiers });
      }
      await wait(120);
      assert(await evalJs(stored) === beforeReport, 'Report shortcuts changed geometry');
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
      await wait(120);
      assert(await evalJs('document.activeElement === ' + trigger), 'Escape did not restore report trigger focus');
      // Reload clean and confirm persisted value survived in Normal mode
      await nav('/studio/gds');
      await wait(450);
      const persisted = await evalJs(`window.localStorage.getItem('pdplayground_gds_studio_v1')?.includes('1850')`);
      assert(persisted, 'Normal Studio localStorage edit did not persist across reload');

      // Click Reset button in toolbar and confirm restoration of original CMOS Inverter state
      await evalJs(`(() => {
        const rst = Array.from(document.querySelectorAll('.gds-btn')).find(b => b.textContent.trim() === 'Reset');
        if (rst) rst.click();
      })()`);
      await wait(250);
      const resetRestored = await evalJs(`!window.localStorage.getItem('pdplayground_gds_studio_v1')?.includes('1850')`);
      assert(resetRestored, 'Studio Reset button did not restore baseline coordinates');
    }

    const fullscreen = "document.querySelector('[data-testid=gds-fullscreen-btn]')";
    await evalJs(fullscreen + '.click()');
    await wait(150);
    assert(await evalJs(fullscreen + ".getAttribute('aria-pressed') === 'true'"), 'Fullscreen did not activate');
    const box = "document.querySelector('[data-testid=gds-canvas] svg').getAttribute('viewBox')";
    const initialBox = await evalJs(box);
    await evalJs("document.querySelector('[title=\"Zoom In\"]').click()");
    await wait(120);
    const zoomed = await evalJs(box);
    assert(zoomed !== initialBox, 'Zoom did not change the canvas');
    const center = await evalJs("(() => { const r = document.querySelector('[data-testid=gds-canvas]').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()");
    for (const [type, dx] of [['mousePressed', 0], ['mouseMoved', 35], ['mouseReleased', 35]]) {
      await send('Input.dispatchMouseEvent', { type, x: center.x + dx, y: center.y, button: 'middle', buttons: type === 'mouseReleased' ? 0 : 4 });
      await wait(60);
    }
    assert(await evalJs(box) !== zoomed, 'Pan did not change the canvas');
    await evalJs(fullscreen + '.click()');

    // Generate genuine binary .gds file from basic hierarchy preset and import via Studio file input
    const { exportLayoutToGdsBinary } = await import('../src/engine/gds/gdsStreamBinary.js');
    const { createBasicHierarchyPreset } = await import('../src/engine/gds/gdsPresets.js');
    const sampleGdsBytes = exportLayoutToGdsBinary(createBasicHierarchyPreset());
    assert(sampleGdsBytes[0] === 0x00 && sampleGdsBytes[1] === 0x06 && sampleGdsBytes[2] === 0x00 && sampleGdsBytes[3] === 0x02, 'Invalid GDSII binary HEADER magic bytes');
    const sampleGdsFile = path.join(userDataDir, 'sample_hier.gds');
    fs.writeFileSync(sampleGdsFile, sampleGdsBytes);

    const docRoot = await send('DOM.getDocument', { depth: 1 });
    const fileInputNode = await send('DOM.querySelector', {
      nodeId: docRoot.root.nodeId,
      selector: 'input[type="file"][accept*=".gds"]',
    });
    assert(fileInputNode?.nodeId > 0, 'GDS Studio binary file import input missing');
    await send('DOM.setFileInputFiles', {
      nodeId: fileInputNode.nodeId,
      files: [sampleGdsFile],
    });
    await wait(450);
    const afterImportText = await evalJs(`document.body.textContent`);
    assert(afterImportText.includes('CHIP_HIER_TOP'), 'Binary .gds import failed to load CHIP_HIER_TOP cell into Studio');

    // Check 3D Cross-Section tab inside Studio
    await evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('.gds-tab-btn')).find(b => b.textContent.includes('3D Stack'));
      if (btn) btn.click();
    })()`);
    await wait(200);
    assert(await evalJs(`Boolean(document.querySelector('[data-testid="gds-cross-section"]'))`), 'Cross section tab failed to render');

    // ─── [4/7] Explore Mode Isolation + Kingdom 8 Studio Banner ────────────────
    const fine = createBasicHierarchyPreset();
    Object.assign(fine.units, { dbuPerUm: 2000, dbuInMeters: 5e-10, gridDbu: 10 });
    const fineFile = path.join(userDataDir, 'half-nm.gds');
    fs.writeFileSync(fineFile, exportLayoutToGdsBinary(fine));
    await send('DOM.setFileInputFiles', { nodeId: fileInputNode.nodeId, files: [fineFile] });
    await wait(350);
    await evalJs("Array.from(document.querySelectorAll('.gds-tab-btn')).find(b => b.textContent.includes('Properties')).click()");
    await wait(100);
    await evalJs("document.querySelector('[data-testid=gds-quick-via-btn]').click()");
    await wait(150);
    assert(await evalJs(`(() => {
      const x = key => Number(document.querySelector('[data-testid=gds-edit-' + key + ']').value);
      return x('x2') - x('x1') === 200 && x('y2') - x('y1') === 200 &&
        document.body.textContent.includes('0.5 nm each');
    })()`), 'A 100 nm via must span 200 DBU on both axes after half-nm import');

    console.log('[4/8] Testing Explore Mode Isolation & Kingdom 8 Studio Launchers...');
    await nav('/explore');
    const exploreBadge = "document.querySelector('[data-testid=explore-gds-studio-badge]')";
    assert(await evalJs(`Boolean(${exploreBadge})`), 'Explore page missing GDS Studio badge');
    assert(await evalJs(`${exploreBadge}.getAttribute('href') === '/explore/studio/gds'`), 'Explore GDS badge must open the Explore studio route');

    await nav('/explore/kingdom/gds');
    await wait(400);
    assert(await evalJs(`Boolean(document.querySelector('[data-testid="gds-studio-banner"]'))`), 'Kingdom 8 missing GDS Studio launcher');
    assert(await evalJs(`Boolean(document.querySelector('[data-testid="studio-card-gds"]'))`), 'Kingdom 8 studio card missing');
    assert(await evalJs(`document.querySelector('[data-testid="launch-gds-studio-btn"]').getAttribute('href') === '/explore/studio/gds'`), 'Explore Kingdom 8 launcher must stay in Explore mode');
    await evalJs(`document.querySelector('[data-testid="launch-gds-studio-btn"]').click()`);
    await wait(450);
    assert(await evalJs(`location.pathname === '/explore/studio/gds' && Boolean(document.querySelector('[data-testid="gds-studio"]'))`), 'Kingdom 8 launcher did not open the GDS Studio');
    assert(await evalJs(`Boolean(document.querySelector('.gds-toolbar__badge--explore'))`), 'Explore studio must show the Explore Sandbox badge');

    // Kingdom 8 studio page mounts the real embedded studio, not the simulated sign-off terminal
    await nav('/explore/kingdom/gds/studio');
    await wait(450);
    const k8Studio = await evalJs(`(() => ({
      mounted: Boolean(document.querySelector('.kingdom-studio-fullscreen-mount [data-testid="gds-studio"]')),
      embedded: Boolean(document.querySelector('.gds-studio--embedded')),
      terminal: Boolean(document.querySelector('.kingdom-studio-signoff-card')),
      header: document.querySelector('.kingdom-studio-page__title')?.textContent || '',
    }))()`);
    assert(k8Studio.mounted && k8Studio.embedded, 'Kingdom 8 studio page did not mount the embedded GDS Studio');
    assert(!k8Studio.terminal, 'Kingdom 8 studio page still renders the simulated sign-off terminal');
    assert(k8Studio.header.includes('GDS Tape-Out Studio'), `Kingdom 8 studio header missing, got "${k8Studio.header}"`);

    // Normal-mode Kingdom 8 studio stays locked for a fresh profile
    await nav('/kingdom/gds/studio');
    await wait(350);
    assert(await evalJs(`Boolean(document.querySelector('.kingdom-studio-locked-card')) && !document.querySelector('[data-testid="gds-studio"]')`), 'Normal-mode Kingdom 8 studio must stay locked until the GDS levels are complete');

    // Filler-cells keeps its own sign-off terminal
    await nav('/explore/kingdom/filler-cells/studio');
    await wait(300);
    assert(await evalJs(`Boolean(document.querySelector('.kingdom-studio-signoff-card')) && !document.querySelector('[data-testid="gds-studio"]')`), 'Filler-cells studio must keep its sign-off terminal');

    // Ensure Explore Studio edits stay in sessionStorage, not Normal localStorage
    await nav('/explore/studio/gds');
    await wait(450);
    const isolatedCheck = await evalJs(`Boolean(window.sessionStorage) && document.querySelector('[data-testid="gds-studio"]') !== null`);
    assert(isolatedCheck, 'Explore Studio route failed to render');

    // ─── [5/7] All 5 Upgraded GDS Curriculum Lessons (Rejection + Genuine Solve) ──
    console.log('[5/8] Testing All 5 GDS Lessons in Explore mode (gds-1..gds-5)...');

    // GDS-1: Reject wrong coordinate, then solve genuine transform & AREF math
    await nav('/explore/kingdom/gds/level/gds-1');
    await setInputVal('[data-testid="gds1-x1-input"]', '9.99');
    await evalJs(`document.querySelector('[data-testid="gds1-verify-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds1-feedback"]')?.className.includes('error')`), 'gds-1 did not reject wrong coordinate');

    await setInputVal('[data-testid="gds1-x1-input"]', '1.38');
    await setInputVal('[data-testid="gds1-aref-input"]', '4');
    await evalJs(`(() => {
      document.querySelector('input[value="opt-polygons-and-layers-only"]').click();
      document.querySelector('input[value="opt-oasis-compression"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds1-verify-btn"]').click()`);
    await wait(250);
    assert(await evalJs(`document.querySelector('.level-page__complete-xp')?.textContent.includes('30/30')`), 'gds-1 genuine solution did not award 30/30');

    // GDS-2: Must FAIL on unfixed DRC/LVS layout even if concepts selected; PASS only after slider & VIA1 fixes
    await nav('/explore/kingdom/gds/level/gds-2');
    await evalJs(`(() => {
      document.querySelector('input[value="opt-tapeout-signoff-gate"]').click();
      document.querySelector('input[value="opt-lvs-open-circuit"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds2-verify-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds2-feedback"]')?.className.includes('error')`), 'gds-2 cheated pass without repairing layout');

    // Boundary test: narrowWidthNm=100 (< 120) must STILL fail DRC
    await setInputVal('[data-testid="gds2-width-slider"]', '100');
    await setInputVal('[data-testid="gds2-spacing-slider"]', '1280');
    await evalJs(`document.querySelector('[data-testid="gds2-toggle-via-btn"]').click()`);
    await wait(180);
    await evalJs(`document.querySelector('[data-testid="gds2-verify-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds2-feedback"]')?.className.includes('error')`), 'gds-2 boundary 100 nm width passed improperly');

    // Fix width to 140 nm (>= 120) -> live DRC/LVS indicators flip to PASS
    await setInputVal('[data-testid="gds2-width-slider"]', '140');
    await wait(200);
    const liveDrcPass = await evalJs(`document.querySelector('[data-testid="gds2-drc-status"]')?.textContent.includes('PASS') && document.querySelector('[data-testid="gds2-lvs-status"]')?.textContent.includes('PASS')`);
    assert(liveDrcPass, 'gds-2 live DRC/LVS indicators did not flip to PASS after repair');
    await evalJs(`document.querySelector('[data-testid="gds2-verify-btn"]').click()`);
    await wait(250);
    assert(await evalJs(`document.querySelector('.level-page__complete-xp')?.textContent.includes('35/35')`), 'gds-2 genuine repair did not award 35/35');

    // GDS-3: Live datatype 20 open experiment + INV_X1 extraction + Stack lookups
    await nav('/explore/kingdom/gds/level/gds-3');
    await evalJs(`document.querySelector('[data-testid="gds3-dt20-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds3-lvs-readout"]')?.textContent.includes('FAIL')`), 'gds-3 datatype 20 experiment did not trigger LVS open');
    await evalJs(`document.querySelector('[data-testid="gds3-dt0-btn"]').click()`);
    await wait(150);
    await setInputVal('[data-testid="gds3-mol-input"]', 'CONTACT');
    await setInputVal('[data-testid="gds3-device-count-input"]', '2');
    await evalJs(`(() => {
      document.querySelector('input[value="opt-feol-transistors"]').click();
      document.querySelector('input[value="opt-datatype-drawing-vs-pin"]').click();
      document.querySelector('input[value="opt-layer-30-m1"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds3-verify-btn"]').click()`);
    await wait(250);
    assert(await evalJs(`document.querySelector('.level-page__complete-xp')?.textContent.includes('40/40')`), 'gds-3 solution did not award 40/40');

    // GDS-4: M3 diode must FAIL at M2 etch stage; unfilled / DRC-bad / >75% overfill CMP must FAIL;
    // M1 diode + clean CMP dummy fill + concepts must PASS dynamically
    await nav('/explore/kingdom/gds/level/gds-4');
    await setInputVal('[data-testid="gds4-ar-input"]', '400');
    await evalJs(`document.querySelector('[data-testid="gds4-mode-m3-diode"]').click()`);
    await evalJs(`(() => {
      document.querySelector('input[value="opt-antenna-jumper-or-low-diode"]').click();
      document.querySelector('input[value="opt-opc-diffraction-correction"]').click();
      document.querySelector('input[value="opt-cmp-dishing-vs-filler"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds4-verify-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds4-feedback"]')?.className.includes('error')`), 'gds-4 failed to reject late M3 diode at M2 etch');

    await evalJs(`document.querySelector('[data-testid="gds4-mode-m1-diode"]').click()`);
    await wait(120);
    assert(await evalJs(`document.querySelector('[data-testid="gds4-sim-status"]')?.textContent.includes('SAFE')`), 'gds-4 simulator did not show SAFE after M1 diode');
    // Without CMP dummy fill, gds-4 must STILL reject
    await evalJs(`document.querySelector('[data-testid="gds4-verify-btn"]').click()`);
    await wait(120);
    assert(await evalJs(`document.querySelector('[data-testid="gds4-feedback"]')?.className.includes('error')`), 'gds-4 allowed bypass without CMP dummy fill!');

    // Test Overlap Union Proof: Naive Sum > Exact Geometric Union Area
    await evalJs(`document.querySelector('[data-testid="gds4-cmp-test-overlap-btn"]').click()`);
    await wait(120);
    const overlapText = await evalJs(`document.querySelector('[data-testid="gds4-cmp-window-detail"]')?.textContent || ''`);
    assert(overlapText.includes('Overlap deduped: 0.5'), `Expected overlap proof to dedupe 0.5 um^2, got "${overlapText}"`);

    // Test Keepout DRC Fail
    await evalJs(`document.querySelector('[data-testid="gds4-cmp-test-drc-btn"]').click()`);
    await wait(120);
    assert(await evalJs(`Boolean(document.querySelector('[data-testid="gds4-cmp-drc-alert"]'))`), 'gds-4 failed to show DRC alert on close keepout fill tile');

    // Test Overfill (>75% Erosion) Fail
    await evalJs(`document.querySelector('[data-testid="gds4-cmp-test-overfill-btn"]').click()`);
    await wait(120);
    await evalJs(`document.querySelector('[data-testid="gds4-verify-btn"]').click()`);
    await wait(120);
    assert(await evalJs(`document.querySelector('[data-testid="gds4-feedback"]')?.className.includes('error')`), 'gds-4 failed to reject >75% overfill erosion plate');

    // Insert DRC-Clean Fill across M1/M2/M3 and PASS cleanly
    await evalJs(`document.querySelector('[data-testid="gds4-cmp-autofill-btn"]').click()`);
    await wait(200);
    const cmpPassBadge = await evalJs(`document.querySelector('[data-testid="gds4-cmp-status"]')?.textContent || ''`);
    assert(cmpPassBadge.includes('ALL LAYERS PASS CMP + DRC'), `Expected CMP lab to pass after autofill, got "${cmpPassBadge}"`);
    await evalJs(`document.querySelector('[data-testid="gds4-verify-btn"]').click()`);
    await wait(250);
    assert(await evalJs(`document.querySelector('.level-page__complete-xp')?.textContent.includes('45/45')`), 'gds-4 solution did not award 45/45');

    // GDS-5 (Capstone): Must start at 0/8, reject initial broken layout, reject 6/8 and 7/8 without CMP fill, repair ALL 8 bugs in UI, verify .gds export, and PASS!
    await nav('/explore/kingdom/gds/level/gds-5');
    await wait(450);
    const startBadge = await evalJs(`document.querySelector('[data-testid="gds5-fixed-count"]')?.textContent || ''`);
    assert(startBadge.includes('0 / 8'), `Expected capstone to start at 0/8 fixed, got "${startBadge}"`);

    await evalJs(`document.querySelector('[data-testid="gds5-verify-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds5-feedback"]')?.className.includes('error')`), 'gds-5 did not block broken initial capstone');

    // Switch embedded Studio right tab to Properties and interactively repair all 7 bugs
    await evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('.gds-tab-btn')).find(b => b.textContent.includes('Properties'));
      if (btn) btn.click();
    })()`);
    await wait(120);

    // Fix 1: W_CLK_M1 y2 -> 4000
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_CLK_M1', true);
    await setInputVal('[data-testid="gds-edit-y2"]', '4000');
    assert(!await evalJs("Boolean(document.querySelector('[data-testid=gds5-feedback]'))"),
      'Editing must clear previous capstone feedback');
    // Fix 2: W_BUS_B y2 -> 3280, y1 -> 3120
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_BUS_B', true);
    await setInputVal('[data-testid="gds-edit-y2"]', '3280');
    await setInputVal('[data-testid="gds-edit-y1"]', '3120');
    // Fix 3: Delete SHORT_BRIDGE_M1
    await setInputVal('[data-testid="gds-shape-selector"]', 'SHORT_BRIDGE_M1', true);
    await evalJs(`document.querySelector('[data-testid="gds-delete-shape-btn"]').click()`);
    await wait(120);
    // Fix 4: Insert VIA1 at (1500, 1800) DBU
    await setInputVal('[data-testid="gds-quick-via-x"]', '1500');
    await setInputVal('[data-testid="gds-quick-via-y"]', '1800');
    await evalJs(`document.querySelector('[data-testid="gds-quick-via-btn"]').click()`);
    await wait(120);
    // Fix 5: W_CTRL_M2 x1 -> 3340
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_CTRL_M2', true);
    await setInputVal('[data-testid="gds-edit-x1"]', '3340');
    // Fix 6: W_ANT_M2 x2 -> 2400 (now 6 / 7 fixed; Bug #7 W_BIAS_DATATYPE still broken!)
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_ANT_M2', true);
    await setInputVal('[data-testid="gds-edit-x2"]', '2400');
    await wait(200);

    const sixOfEight = await evalJs(`document.querySelector('[data-testid="gds5-fixed-count"]')?.textContent || ''`);
    assert(sixOfEight.includes('6 / 8'), `Expected 6 / 8 fixed before fixing datatype + CMP, got "${sixOfEight}"`);
    await evalJs(`document.querySelector('input[value="opt-full-flow-summary"]').click()`);
    await evalJs(`document.querySelector('[data-testid="gds5-verify-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds5-feedback"]')?.className.includes('error')`), 'gds-5 allowed bypass with 6/8 fixes!');

    // A stream has regenerated object IDs and no exercise metadata.
    // Re-import after a successful export and verify that the previous evidence expires.
    await evalJs("document.querySelector('[data-testid=gds5-verify-export-btn]').click()");
    await wait(150);
    assert(await evalJs("document.querySelector('[data-testid=gds5-export-status]').textContent.includes('round-trip verified')"), 'Missing initial export evidence');
    const { buildSolvedTapeoutCapstoneForVerification } = await import('../src/engine/gds/gdsPresets.js');
    const repairedFile = path.join(userDataDir, 'repaired.gds');
    fs.writeFileSync(repairedFile, exportLayoutToGdsBinary(buildSolvedTapeoutCapstoneForVerification()));
    const capRoot = await send('DOM.getDocument', { depth: 1 });
    const capInput = await send('DOM.querySelector', { nodeId: capRoot.root.nodeId, selector: '.gds-capstone-challenge input[type=file]' });
    await send('DOM.setFileInputFiles', { nodeId: capInput.nodeId, files: [repairedFile] });
    await wait(450);
    assert(await evalJs("document.querySelector('[data-testid=gds5-fixed-count]').textContent.includes('8 / 8')"), 'Imported repairs must survive regenerated IDs');
    assert(!await evalJs("document.querySelector('[data-testid=gds5-export-status]')?.textContent.includes('round-trip verified')"), 'Import retained stale export evidence');

    await evalJs("document.querySelector('[data-testid=gds5-verify-btn]').click()");
    await wait(150);
    assert(await evalJs("document.querySelector('[data-testid=gds5-feedback]')?.className.includes('error')"), 'Re-import must require fresh export verification');

    // Verify Reset 8 Seeded Bugs button restores all 8 violations cleanly back to 0 / 8
    await evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('.gds5-reset-btn')).find(b => b.textContent.includes('Reset'));
      if (btn) btn.click();
    })()`);
    await wait(200);
    const resetBadge = await evalJs(`document.querySelector('[data-testid="gds5-fixed-count"]')?.textContent || ''`);
    assert(resetBadge.includes('0 / 8'), `Capstone Reset button failed to restore 0 / 8 state, got "${resetBadge}"`);

    // Complete all 7 repairs cleanly
    await evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('.gds-tab-btn')).find(b => b.textContent.includes('Properties'));
      if (btn) btn.click();
    })()`);
    await wait(100);
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_CLK_M1', true);
    await setInputVal('[data-testid="gds-edit-y2"]', '4000');
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_BUS_B', true);
    await setInputVal('[data-testid="gds-edit-y2"]', '3280');
    await setInputVal('[data-testid="gds-edit-y1"]', '3120');
    await setInputVal('[data-testid="gds-shape-selector"]', 'SHORT_BRIDGE_M1', true);
    await evalJs(`document.querySelector('[data-testid="gds-delete-shape-btn"]').click()`);
    await wait(100);
    await setInputVal('[data-testid="gds-quick-via-x"]', '1500');
    await setInputVal('[data-testid="gds-quick-via-y"]', '1800');
    await evalJs(`document.querySelector('[data-testid="gds-quick-via-btn"]').click()`);
    await wait(100);
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_CTRL_M2', true);
    await setInputVal('[data-testid="gds-edit-x1"]', '3340');
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_ANT_M2', true);
    await setInputVal('[data-testid="gds-edit-x2"]', '2400');
    // Fix 7: W_BIAS_DATATYPE datatype -> 0 (still 7 / 8 without CMP fill -> must FAIL submit!)
    await setInputVal('[data-testid="gds-shape-selector"]', 'W_BIAS_DATATYPE', true);
    await setInputVal('[data-testid="gds-edit-datatype"]', '0', true);
    await wait(200);
    const sevenOfEight = await evalJs(`document.querySelector('[data-testid="gds5-fixed-count"]')?.textContent || ''`);
    assert(sevenOfEight.includes('7 / 8'), `Expected 7 / 8 fixed before CMP fill, got "${sevenOfEight}"`);
    await evalJs(`document.querySelector('input[value="opt-full-flow-summary"]').click()`);
    await evalJs(`document.querySelector('[data-testid="gds5-verify-btn"]').click()`);
    await wait(150);
    assert(await evalJs(`document.querySelector('[data-testid="gds5-feedback"]')?.className.includes('error')`), 'gds-5 allowed bypass at 7/8 without CMP fill!');

    // Fix 8: Switch to Signoff tab and insert DRC-Clean Dummy Metal Fill
    await evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('.gds-tab-btn')).find(b => b.textContent.includes('Signoff'));
      if (btn) btn.click();
    })()`);
    await wait(150);
    await evalJs(`document.querySelector('[data-testid="gds-cmp-autofill-btn"]').click()`);
    await wait(250);

    const endBadge = await evalJs(`document.querySelector('[data-testid="gds5-fixed-count"]')?.textContent || ''`);
    assert(endBadge.includes('8 / 8'), `Expected 8 / 8 fixed after CMP dummy fill, got "${endBadge}"`);

    // Check embedded Studio Signoff verification dashboard updated to clean PASS banner
    const studioDashBanner = await evalJs(`document.querySelector('[data-testid="gds-readiness-banner"]')?.textContent || ''`);
    assert(
      studioDashBanner.includes('VERIFIED (Educational Model)') && studioDashBanner.includes('Active Issues: 0'),
      `Studio Verification dashboard did not flip to VERIFIED / Active Issues: 0 after 8 repairs: "${studioDashBanner}"`
    );

    // Verify binary .gds export & select flow summary
    await evalJs(`document.querySelector('[data-testid="gds5-verify-export-btn"]').click()`);
    await wait(180);
    const expStatus = await evalJs(`document.querySelector('[data-testid="gds5-export-status"]')?.textContent || ''`);
    assert(expStatus.includes('round-trip verified'), `Binary .gds verification status unexpected: "${expStatus}"`);

    await evalJs(`document.querySelector('input[value="opt-full-flow-summary"]').click()`);
    await evalJs(`document.querySelector('[data-testid="gds5-verify-btn"]').click()`);
    await wait(300);
    const gds5CompleteText = await evalJs(`document.querySelector('.level-page__complete-banner')?.textContent || ''`);
    assert(
      gds5CompleteText.includes('50/50') && gds5CompleteText.includes('Educational Tape-Out Readiness'),
      `Expected 50/50 Educational Tape-Out Readiness overlay, got "${gds5CompleteText}"`
    );

    // ─── [6/8] Normal Mode: unlock order, XP, stars, artifact persistence & studio unlock ──
    console.log('[6/8] Testing Normal mode journey gds-1..gds-5 (unlock order, XP, stars, artifact, studio unlock)...');
    const PLAYER_KEY = 'pdplayground_player_v2';
    const readPlayer = async () => JSON.parse(await evalJs(`localStorage.getItem('${PLAYER_KEY}') || 'null'`));
    const afterExplore = await readPlayer();
    const exploreLeaked = Object.keys(afterExplore?.levelProgress || {}).filter((id) => id.startsWith('gds-'));
    assert(exploreLeaked.length === 0, `Explore lessons must not write Normal progress, found ${exploreLeaked.join(', ')}`);

    // Seed a profile that has finished Kingdoms 1-7 so Kingdom 8 is unlocked through the real rules.
    const { KINGDOMS } = await import('../src/data/kingdomsData.js');
    const gdsKingdom = KINGDOMS.find((k) => k.id === 'gds');
    const seedProgress = {};
    for (const k of KINGDOMS.filter((kk) => kk.order < gdsKingdom.order)) {
      for (const l of k.levels) seedProgress[l.id] = { completed: true, stars: 3, xpEarned: l.xpReward, verified: true, artifacts: {} };
    }
    await evalJs(`(() => {
      const base = JSON.parse(localStorage.getItem('${PLAYER_KEY}') || '{}');
      localStorage.setItem('${PLAYER_KEY}', JSON.stringify({ ...base, levelProgress: ${JSON.stringify(seedProgress)}, totalXP: 0 }));
    })()`);

    const isLocked = async (levelId) => {
      await nav(`/kingdom/gds/level/${levelId}`);
      await wait(250);
      return evalJs(`Boolean(document.querySelector('.level-page__locked-banner'))`);
    };
    const expectNoXpChange = async (levelId, xpBefore, label) => {
      await wait(150);
      const pl = await readPlayer();
      assert(!pl.levelProgress[levelId]?.completed, `${label}: ${levelId} must not be marked complete`);
      assert(pl.totalXP === xpBefore, `${label}: total XP changed from ${xpBefore} to ${pl.totalXP}`);
    };
    const expectAward = async (levelId, xpBefore, reward, bonus, label) => {
      const shown = await evalJs(`document.querySelector('.level-page__complete-xp')?.textContent || ''`);
      assert(shown.includes(`+${reward} XP`), `${label}: expected "+${reward} XP", got "${shown}"`);
      await wait(200);
      const pl = await readPlayer();
      const lp = pl.levelProgress[levelId];
      assert(lp?.completed === true && lp.xpEarned === reward, `${label}: completion not persisted`);
      assert(lp.stars === 3, `${label}: full-score solution should earn 3 stars, got ${lp.stars}`);
      assert(pl.totalXP === xpBefore + reward + bonus, `${label}: expected total XP ${xpBefore + reward + bonus}, got ${pl.totalXP}`);
      return pl;
    };

    // Unlock order: gds-1 open, gds-2..gds-5 locked, studio locked.
    assert(!(await isLocked('gds-1')), 'gds-1 must be unlocked once Kingdoms 1-7 are complete');
    for (const id of ['gds-2', 'gds-3', 'gds-4', 'gds-5']) assert(await isLocked(id), `${id} must be locked before the previous GDS level is complete`);

    // gds-1: a wrong answer earns nothing, the real answer earns 30 XP and 3 stars.
    await nav('/kingdom/gds/level/gds-1');
    await wait(250);
    let xp = (await readPlayer()).totalXP;
    await setInputVal('[data-testid="gds1-x1-input"]', '9.99');
    await setInputVal('[data-testid="gds1-aref-input"]', '4');
    await evalJs(`document.querySelector('[data-testid="gds1-verify-btn"]').click()`);
    await wait(200);
    assert(await evalJs(`document.querySelector('[data-testid="gds1-feedback"]')?.className.includes('error')`), 'Normal gds-1 must reject a wrong coordinate');
    await expectNoXpChange('gds-1', xp, 'gds-1 wrong answer');
    await setInputVal('[data-testid="gds1-x1-input"]', '1.38');
    await evalJs(`(() => {
      document.querySelector('input[value="opt-polygons-and-layers-only"]').click();
      document.querySelector('input[value="opt-oasis-compression"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds1-verify-btn"]').click()`);
    await wait(300);
    let pl = await expectAward('gds-1', xp, 30, 0, 'gds-1');
    assert(!(await isLocked('gds-2')), 'gds-2 must unlock after gds-1');
    assert(await isLocked('gds-3'), 'gds-3 must stay locked until gds-2 is complete');

    // gds-2: concepts alone on the unrepaired layout earn nothing; repairing the layout earns 35 XP.
    await nav('/kingdom/gds/level/gds-2');
    await wait(250);
    xp = pl.totalXP;
    await evalJs(`(() => {
      document.querySelector('input[value="opt-tapeout-signoff-gate"]').click();
      document.querySelector('input[value="opt-lvs-open-circuit"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds2-verify-btn"]').click()`);
    await wait(200);
    assert(await evalJs(`document.querySelector('[data-testid="gds2-feedback"]')?.className.includes('error')`), 'Normal gds-2 must reject the unrepaired layout');
    await expectNoXpChange('gds-2', xp, 'gds-2 unrepaired layout');
    await setInputVal('[data-testid="gds2-width-slider"]', '140');
    await setInputVal('[data-testid="gds2-spacing-slider"]', '1280');
    await evalJs(`document.querySelector('[data-testid="gds2-toggle-via-btn"]').click()`);
    await wait(200);
    await evalJs(`document.querySelector('[data-testid="gds2-verify-btn"]').click()`);
    await wait(300);
    pl = await expectAward('gds-2', xp, 35, 0, 'gds-2');

    // gds-3: an incomplete submission earns nothing; the full extraction answer earns 40 XP.
    await nav('/kingdom/gds/level/gds-3');
    await wait(250);
    xp = pl.totalXP;
    await setInputVal('[data-testid="gds3-mol-input"]', 'CONTACT');
    await evalJs(`document.querySelector('[data-testid="gds3-verify-btn"]').click()`);
    await wait(200);
    assert(await evalJs(`document.querySelector('[data-testid="gds3-feedback"]')?.className.includes('error')`), 'Normal gds-3 must reject an incomplete submission');
    await expectNoXpChange('gds-3', xp, 'gds-3 incomplete');
    await setInputVal('[data-testid="gds3-device-count-input"]', '2');
    await evalJs(`(() => {
      document.querySelector('input[value="opt-feol-transistors"]').click();
      document.querySelector('input[value="opt-datatype-drawing-vs-pin"]').click();
      document.querySelector('input[value="opt-layer-30-m1"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds3-verify-btn"]').click()`);
    await wait(300);
    pl = await expectAward('gds-3', xp, 40, 0, 'gds-3');

    // gds-4: a safe antenna fix without CMP fill earns nothing; antenna + clean dummy fill earns 45 XP.
    await nav('/kingdom/gds/level/gds-4');
    await wait(250);
    xp = pl.totalXP;
    await setInputVal('[data-testid="gds4-ar-input"]', '400');
    await evalJs(`document.querySelector('[data-testid="gds4-mode-m1-diode"]').click()`);
    await evalJs(`(() => {
      document.querySelector('input[value="opt-antenna-jumper-or-low-diode"]').click();
      document.querySelector('input[value="opt-opc-diffraction-correction"]').click();
      document.querySelector('input[value="opt-cmp-dishing-vs-filler"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds4-verify-btn"]').click()`);
    await wait(200);
    assert(await evalJs(`document.querySelector('[data-testid="gds4-feedback"]')?.className.includes('error')`), 'Normal gds-4 must reject a submission without CMP dummy fill');
    await expectNoXpChange('gds-4', xp, 'gds-4 without CMP fill');
    await evalJs(`document.querySelector('[data-testid="gds4-cmp-autofill-btn"]').click()`);
    await wait(250);
    await evalJs(`document.querySelector('[data-testid="gds4-verify-btn"]').click()`);
    await wait(300);
    pl = await expectAward('gds-4', xp, 45, 0, 'gds-4');

    // Studio still locked with gds-5 outstanding.
    await nav('/kingdom/gds/studio');
    await wait(300);
    assert(await evalJs(`Boolean(document.querySelector('.kingdom-studio-locked-card'))`), 'Studio must stay locked while gds-5 is incomplete');

    // gds-5: the seeded broken layout cannot pass even with export evidence and the right concept answer.
    await nav('/kingdom/gds/level/gds-5');
    await wait(450);
    xp = pl.totalXP;
    await evalJs("document.querySelector('[data-testid=gds5-verify-export-btn]').click()");
    await wait(180);
    await evalJs(`document.querySelector('input[value="opt-full-flow-summary"]').click()`);
    await evalJs(`document.querySelector('[data-testid="gds5-verify-btn"]').click()`);
    await wait(250);
    assert(await evalJs(`document.querySelector('[data-testid="gds5-feedback"]')?.className.includes('error')`), 'Normal gds-5 must reject the seeded broken layout');
    await expectNoXpChange('gds-5', xp, 'gds-5 broken layout bypass');

    // Import the repaired binary .gds stream, re-verify the export, and pass.
    const normalRoot = await send('DOM.getDocument', { depth: 1 });
    const normalCapInput = await send('DOM.querySelector', { nodeId: normalRoot.root.nodeId, selector: '.gds-capstone-challenge input[type=file]' });
    await send('DOM.setFileInputFiles', { nodeId: normalCapInput.nodeId, files: [repairedFile] });
    await wait(450);
    assert(await evalJs("document.querySelector('[data-testid=gds5-fixed-count]').textContent.includes('8 / 8')"), 'Normal capstone import must restore 8 / 8 repairs');
    await evalJs(`document.querySelector('[data-testid="gds5-verify-btn"]').click()`);
    await wait(250);
    assert(await evalJs(`document.querySelector('[data-testid="gds5-feedback"]')?.className.includes('error')`), 'Imported layout must need a fresh export round trip before passing');
    await expectNoXpChange('gds-5', xp, 'gds-5 stale export evidence');
    await evalJs("document.querySelector('[data-testid=gds5-verify-export-btn]').click()");
    await wait(180);
    await evalJs(`document.querySelector('[data-testid="gds5-verify-btn"]').click()`);
    await wait(350);
    // +50 level XP and +50 platform bonus for completing Kingdom 8 (it has no sanity checks).
    pl = await expectAward('gds-5', xp, 50, 50, 'gds-5');
    const capProgress = pl.levelProgress['gds-5'];
    assert(pl.kingdomProgress?.gds?.bonusAwarded === true, 'Kingdom 8 completion bonus not recorded');
    assert(capProgress.artifacts?.kind === 'gds.mask_stream' && capProgress.artifacts?.sourceLevelId === 'gds-5', 'gds-5 mask stream artifact not persisted');
    assert(pl.studentDesignArtifacts?.['gds.mask_stream']?.measurements?.cmpFailedWindows === 0, 'Shared design artifact map missing gds.mask_stream');

    // Replaying a completed level must not award XP again.
    const xpAfterKingdom = pl.totalXP;
    await nav('/kingdom/gds/level/gds-1');
    await wait(300);
    await setInputVal('[data-testid="gds1-x1-input"]', '1.38');
    await setInputVal('[data-testid="gds1-aref-input"]', '4');
    await evalJs(`(() => {
      document.querySelector('input[value="opt-polygons-and-layers-only"]').click();
      document.querySelector('input[value="opt-oasis-compression"]').click();
    })()`);
    await evalJs(`document.querySelector('[data-testid="gds1-verify-btn"]').click()`);
    await wait(300);
    assert(await evalJs(`document.querySelector('.level-page__complete-xp')?.textContent.includes('Already Earned')`), 'Replay must report XP as already earned');
    await wait(150);
    assert((await readPlayer()).totalXP === xpAfterKingdom, 'Replay changed total XP');

    await nav('/kingdom/gds');
    await wait(350);
    assert(await evalJs(`document.querySelector('[data-testid="studio-card-gds"]')?.className.includes('--unlocked')`), 'Kingdom 8 studio card must unlock after all GDS levels');
    assert(await evalJs(`document.querySelector('[data-testid="launch-gds-studio-btn"]').getAttribute('href') === '/studio/gds'`), 'Normal Kingdom 8 launcher must open the Normal studio route');
    await nav('/kingdom/gds/studio');
    await wait(450);
    assert(await evalJs(`Boolean(document.querySelector('.kingdom-studio-fullscreen-mount [data-testid="gds-studio"]')) && !document.querySelector('.kingdom-studio-signoff-card') && !document.querySelector('.gds-toolbar__badge--explore')`), 'Unlocked Normal Kingdom 8 studio must mount the real GDS Studio');

    // ─── [7/8] Responsive Verification (phone, tablet, desktop) ───────────────
    console.log('[7/8] Verifying responsive rendering at 360, 390, 820 and 1440 px...');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await nav('/studio/gds');
    await wait(350);
    assert(await evalJs(`Boolean(document.querySelector('[data-testid="gds-studio"]'))`), 'Studio crashed in mobile viewport');
    await evalJs(fullscreen + '.click()');
    await wait(150);
    assert(await evalJs(`(() => {
      const studio = document.querySelector('.gds-studio--fullscreen');
      studio.scrollTop = studio.scrollHeight;
      return studio.scrollWidth <= studio.clientWidth + 1 && studio.scrollTop > 0 &&
        Math.abs(studio.getBoundingClientRect().height - innerHeight) <= 2;
    })()`), 'Mobile fullscreen must fit horizontally and scroll to the verification panel');
    await evalJs(fullscreen + '.click()');
    await wait(100);

    // Every GDS page must fit horizontally at phone, tablet and desktop widths.
    const responsiveRoutes = [
      '/explore/kingdom/gds', '/explore/studio/gds', '/explore/kingdom/gds/studio',
      '/explore/kingdom/gds/level/gds-1', '/explore/kingdom/gds/level/gds-2', '/explore/kingdom/gds/level/gds-3',
      '/explore/kingdom/gds/level/gds-4', '/explore/kingdom/gds/level/gds-5',
    ];
    const viewports = [
      { name: 'phone-360', width: 360, height: 780, mobile: true },
      { name: 'phone-390', width: 390, height: 844, mobile: true },
      { name: 'tablet-820', width: 820, height: 1180, mobile: true },
      { name: 'desktop-1440', width: 1440, height: 900, mobile: false },
    ];
    for (const vp of viewports) {
      await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
      for (const route of responsiveRoutes) {
        await nav(route);
        await wait(350);
        const fit = await evalJs(`({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })`);
        assert(fit.sw <= fit.cw + 1, `${vp.name} ${route}: page is ${fit.sw}px wide for a ${fit.cw}px viewport`);
      }
    }

    // ─── [8/8] Zero Errors & Zero External Requests Check ──────────────────────
    console.log('[8/8] Checking runtime errors and privacy network log...');
    assert(runtimeErrors.length === 0, `Runtime console errors encountered: ${runtimeErrors.join('; ')}`);
    assert(externalRequests.length === 0, `Unexpected external HTTP calls: ${externalRequests.join('; ')}`);

    console.log('\n✅ ALL GDS STUDIO & KINGDOM 8 REAL-BROWSER E2E CHECKS PASSED WITH ZERO ERRORS!');
  } finally {
    const killTree = (p) => {
      if (!p?.pid) return;
      try {
        if (process.platform === 'win32') {
          execSync(`taskkill /PID ${p.pid} /T /F`, { stdio: 'ignore' });
        } else {
          p.kill('SIGKILL');
        }
      } catch {}
    };
    try { if (ws) ws.close(); } catch {}
    killTree(browserProc);
    killTree(previewProc);
    try { if (userDataDir && fs.existsSync(userDataDir)) fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

runE2E()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\n❌ GDS E2E FAILED:', err);
    process.exit(1);
  });
