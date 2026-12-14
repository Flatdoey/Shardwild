'use strict';
/* Pixel 7 landscape, touch, served under /Shardwild/. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const {chromium, devices} = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const PORT = 4173;

function serve() {
  return http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/Shardwild') u = '/Shardwild/';
    if (u === '/Shardwild/') u = '/Shardwild/index.html';
    if (!u.startsWith('/Shardwild/')) { res.statusCode = 404; res.end('not found'); return; }
    const rel = u.slice('/Shardwild/'.length);
    const fp = path.normalize(path.join(ROOT, rel));
    if (!fp.startsWith(ROOT)) { res.statusCode = 403; res.end('no'); return; }
    fs.readFile(fp, (err, data) => {
      if (err) { res.statusCode = 404; res.end('missing'); return; }
      const ext = path.extname(fp);
      const types = {'.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png'};
      res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
      res.end(data);
    });
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function frames(page, n) {
  await page.evaluate(count => new Promise(resolve => {
    let i = 0;
    const step = () => { if (++i >= count) resolve(); else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), n);
}

async function nudge(cdp, page, x, y, dx, dy) {
  const pt = (px, py) => ({x: px, y: py, id: 1, radiusX: 2, radiusY: 2, force: 1});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [pt(x, y)]});
  try {
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [pt(x + dx, y + dy)]});
      await page.waitForTimeout(40);
    }
  } finally {
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  }
}

async function walkTo(page, cdp, tx, ty, until, steps) {
  let last = null, stuck = 0;
  for (let n = 0; n < steps; n++) {
    if (await page.evaluate(until)) return;
    const pos = await page.evaluate(() => {
      const P = window.__shardwild.P, m = window.__shardwild.layout.move;
      return {x: P.x, y: P.y, mx: m.x, my: m.y};
    });
    let dx = tx - pos.x, dy = ty - pos.y;
    const len = Math.hypot(dx, dy) || 1;
    let sx = dx / len * 58, sy = dy / len * 58;
    if (last && Math.hypot(pos.x - last.x, pos.y - last.y) < 2) stuck++;
    else stuck = 0;
    last = {x: pos.x, y: pos.y};
    if (stuck) { const px = -sy, py = sx; sx = px * (stuck % 2 ? 1 : -1); sy = py * (stuck % 2 ? 1 : -1); }
    await nudge(cdp, page, pos.mx, pos.my, sx, sy);
  }
  if (!(await page.evaluate(until))) {
    const pos = await page.evaluate(() => ({x: window.__shardwild.P.x, y: window.__shardwild.P.y, hub: window.__shardwild.world.isHub, chest: window.__shardwild.chestOpen}));
    throw new Error('walk failed toward ' + tx + ',' + ty + ' at ' + JSON.stringify(pos));
  }
}

async function drag(cdp, page, x1, y1, x2, y2) {
  const pt = (x, y) => ({x: Math.round(x), y: Math.round(y), id: 1, radiusX: 2, radiusY: 2, force: 1});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [pt(x1, y1)]});
  await page.waitForTimeout(40);
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [pt(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps)]
    });
    await page.waitForTimeout(28);
  }
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await frames(page, 3);
}

async function longPress(cdp, page, x, y) {
  const pt = (x, y) => ({x: Math.round(x), y: Math.round(y), id: 1, radiusX: 2, radiusY: 2, force: 1});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [pt(x, y)]});
  await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await frames(page, 3);
}

async function tapAt(cdp, page, x, y) {
  const pt = (x, y) => ({x: Math.round(x), y: Math.round(y), id: 1, radiusX: 2, radiusY: 2, force: 1});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [pt(x, y)]});
  await page.waitForTimeout(50);
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await frames(page, 3);
}

async function holdTouch(cdp, page, x, y, dx, dy, ms, afterStart) {
  const pt = (px, py) => ({x: Math.round(px), y: Math.round(py), id: 1, radiusX: 2, radiusY: 2, force: 1});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [pt(x, y)]});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [pt(x + dx, y + dy)]});
  if (afterStart) await afterStart();
  if (ms > 0) await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await frames(page, 2);
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function circleHitsRect(cx, cy, r, rect) {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  return Math.hypot(cx - nx, cy - ny) < r;
}

async function walkOntoPortal(page, cdp, x, y) {
  await page.evaluate(({x, y}) => { window.__shardwild._walk = {x, y}; }, {x, y});
  await walkTo(page, cdp, x, y, () => {
    const P = window.__shardwild.P, t = window.__shardwild._walk;
    return Math.hypot(P.x - t.x, P.y - t.y) < 8;
  }, 64);
  await frames(page, 4);
}

async function tapEnterPortal(page) {
  await page.waitForFunction(() => window.__shardwild.ui.some(r => r.tag === 'portal-enter'), {timeout: 4000});
  const btn = await page.evaluate(() => window.__shardwild.ui.find(r => r.tag === 'portal-enter'));
  assert(btn && btn.h >= 48 && btn.w >= 160, 'Enter button ' + JSON.stringify(btn));
  await page.touchscreen.tap(btn.x + btn.w / 2, btn.y + btn.h / 2);
  await frames(page, 4);
  return btn;
}

async function tapTag(page, pred) {
  const ui = await page.evaluate(() => window.__shardwild.ui);
  const r = ui.find(pred);
  if (!r) throw new Error('no ui match among ' + ui.map(x => x.tag).filter(Boolean).join(','));
  await page.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2);
  await frames(page, 2);
  return r;
}

function audioOf(page) {
  return page.evaluate(() => window.__shardwild.audio);
}

async function fireBurst(page, cdp) {
  const aim = await page.evaluate(() => window.__shardwild.layout.aim);
  await nudge(cdp, page, aim.x, aim.y, 46, -8);
  await frames(page, 4);
}

async function chestNames(page) {
  return page.evaluate(() => window.__shardwild.slots.filter(s => s.area === 'chest').map(s => s.name));
}

async function openChestTab(page, tab) {
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === tab);
  for (let i = 0; i < 8; i++) {
    const names = await chestNames(page);
    if (names[0] && names[0].indexOf('Splintered') === 0) return;
    await tapTag(page, r => r.tag === 'chest-prev');
  }
}

async function findChest(page, includes) {
  for (let i = 0; i < 16; i++) {
    const names = await chestNames(page);
    if (includes.every(w => names.some(n => n && n.indexOf(w) >= 0))) return names;
    await tapTag(page, r => r.tag === 'chest-next');
  }
  throw new Error('chest missing ' + includes.join(', '));
}

async function charactersVaultWeapons(page, cdp) {
  await tapTag(page, r => r.tag === 'char-select');
  await page.waitForFunction(() => window.__shardwild.state === 'title');
  await frames(page, 3);
  const selectButtons = await page.evaluate(() => window.__shardwild.ui.filter(r => r.tag === 'char-play' || r.tag === 'char-new' || r.tag === 'char-delete' || r.tag === 'char-continue'));
  assert(selectButtons.length >= 4, 'character select buttons missing');
  for (const b of selectButtons) assert(b.w >= 44 && b.h >= 40, 'character button too small ' + JSON.stringify(b));
  await tapTag(page, r => r.tag === 'char-new');
  await frames(page, 2);
  await tapTag(page, r => r.tag === 'class-pick' && r.tab === 'archer');
  await page.waitForFunction(() => window.__shardwild.state === 'play' && window.__shardwild.P.cls === 'archer');
  await frames(page, 4);
  assert(await page.evaluate(() => window.__shardwild.place === 'haven'), 'new hero did not start in the Haven');
  await page.evaluate(() => window.__shardwild.clearInv());
  const chest = await page.evaluate(() => window.__shardwild.world.chest);
  await walkTo(page, cdp, chest.x, chest.y, () => window.__shardwild.chestOpen, 18);
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'pots');
  let wind = null;
  for (let i = 0; i < 6 && !wind; i++) {
    wind = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Elixir of Wind'));
    if (!wind) await tapTag(page, r => r.tag === 'chest-next');
  }
  assert(wind, 'Elixir of Wind missing from the test chest');
  await page.touchscreen.tap(wind.x + wind.w / 2, wind.y + wind.h / 2);
  await frames(page, 3);
  assert(await page.evaluate(() => window.__shardwild.P.inv.some(it => it && it.name === 'Elixir of Wind')), 'archer did not take Elixir of Wind');

  await tapTag(page, r => r.tag === 'char-select');
  await page.waitForFunction(() => window.__shardwild.state === 'title');
  await frames(page, 4);
  const roster = await page.evaluate(() => window.__shardwild.chars);
  assert(roster.filter(Boolean).length === 2, 'expected 2 heroes ' + JSON.stringify(roster));
  assert(roster[0].cls === 'wizard' && roster[1].cls === 'archer', 'hero order ' + JSON.stringify(roster));
  assert(roster[1].inv.indexOf('Elixir of Wind') >= 0, 'archer inventory was not saved ' + JSON.stringify(roster[1]));
  assert(roster[0].inv.indexOf('Elixir of Wind') < 0, 'wizard inventory picked up the archer elixir ' + JSON.stringify(roster[0]));
  const sprites = await page.evaluate(() => {
    const c = document.getElementById('game');
    const g = c.getContext('2d', {alpha: false});
    const dpr = c.width / window.innerWidth;
    return window.__shardwild.ui.filter(r => r.tag === 'char-play').map(r => {
      const x = Math.floor((r.x + 8) * dpr);
      const y = Math.floor((r.y - 108) * dpr);
      const w = Math.max(4, Math.floor((r.w - 16) * dpr));
      const h = Math.floor(96 * dpr);
      const img = g.getImageData(Math.max(0, x), Math.max(0, y), w, h).data;
      let n = 0;
      for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 140) n++;
      return n;
    });
  });
  assert(sprites.length === 2 && sprites.every(n => n > 12), 'hero sprites missing on character select ' + JSON.stringify(sprites));
  await page.screenshot({path: path.join(ART, 'screenshot_character_select.png')});

  await tapTag(page, r => r.tag === 'char-play' && r.slot === 0);
  await page.waitForFunction(() => window.__shardwild.state === 'play' && window.__shardwild.P.cls === 'wizard');
  await frames(page, 3);
  const pyroInv = await page.evaluate(() => window.__shardwild.P.inv.map(it => it && it.name));
  assert(pyroInv.indexOf('Elixir of Wind') < 0, 'switching to wizard showed the archer elixir ' + JSON.stringify(pyroInv));
  await page.evaluate(() => window.__shardwild.clearInv());
  const pyroChest = await page.evaluate(() => window.__shardwild.world.chest);
  await walkTo(page, cdp, pyroChest.x, pyroChest.y, () => window.__shardwild.chestOpen, 18);
  await openChestTab(page, 'archer');
  const bow = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Splintered Bow'));
  assert(bow, 'Splintered Bow missing from the archer tab');
  await page.touchscreen.tap(bow.x + bow.w / 2, bow.y + bow.h / 2);
  await frames(page, 3);
  assert(await page.evaluate(() => window.__shardwild.P.inv.some(it => it && it.name === 'Splintered Bow') && !(window.__shardwild.P.eq.weapon && window.__shardwild.P.eq.weapon.name === 'Splintered Bow')), 'wizard should hold the bow in the backpack');

  await walkTo(page, cdp, pyroChest.x + 40, pyroChest.y, () => !window.__shardwild.chestOpen, 12);
  const vaultDoor = await page.evaluate(() => window.__shardwild.world.vault);
  assert(vaultDoor, 'Haven is missing the vault portal');
  await walkOntoPortal(page, cdp, vaultDoor.x, vaultDoor.y);
  assert(await page.evaluate(() => window.__shardwild.place) === 'haven', 'walking onto the Vault teleported');
  await tapEnterPortal(page);
  await frames(page, 3);
  assert(await page.evaluate(() => window.__shardwild.place === 'vault' && window.__shardwild.foes.length === 0), 'vault should be empty of enemies');
  await frames(page, 2);
  assert(!(await page.evaluate(() => window.__shardwild.ui.some(r => r.tag === 'char-select'))), 'Heroes button is visible in the Vault');
  const vaultSelect = await page.evaluate(() => { window.__shardwild.openCharSelect(); return window.__shardwild.state; });
  assert(vaultSelect === 'play', 'character select opened from the Vault');
  const vchest = await page.evaluate(() => window.__shardwild.world.chests[0]);
  await walkTo(page, cdp, vchest.x, vchest.y, () => window.__shardwild.vaultOpen === 0, 16);
  const bowSlot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Splintered Bow'));
  assert(bowSlot, 'bow left the backpack before the vault opened');
  await page.touchscreen.tap(bowSlot.x + bowSlot.w / 2, bowSlot.y + bowSlot.h / 2);
  await frames(page, 4);
  const stored = await page.evaluate(() => ({
    vault: window.__shardwild.vaultItems,
    inv: window.__shardwild.P.inv.map(it => it && it.name),
    open: window.__shardwild.vaultOpen
  }));
  assert(stored.open === 0, 'vault chest closed after storing');
  assert(stored.vault[0].indexOf('Splintered Bow') >= 0, 'vault did not keep the bow ' + JSON.stringify(stored.vault));
  assert(stored.inv.indexOf('Splintered Bow') < 0, 'bow stayed in the backpack ' + JSON.stringify(stored.inv));
  const vaultSlots = await page.evaluate(() => window.__shardwild.slots.filter(s => s.area === 'vault').length);
  assert(vaultSlots === 8, 'vault chest should show 8 slots, got ' + vaultSlots);
  await page.screenshot({path: path.join(ART, 'screenshot_vault_chest.png')});

  const exit = await page.evaluate(() => window.__shardwild.world.portal);
  await walkOntoPortal(page, cdp, exit.x, exit.y);
  assert(await page.evaluate(() => window.__shardwild.place) === 'vault', 'walking onto the vault exit teleported');
  await tapEnterPortal(page);
  assert(await page.evaluate(() => window.__shardwild.place === 'haven' && !!window.__shardwild.world.chest), 'exit portal did not return to the Haven');

  await tapTag(page, r => r.tag === 'char-select');
  await page.waitForFunction(() => window.__shardwild.state === 'title');
  await tapTag(page, r => r.tag === 'char-play' && r.slot === 1);
  await page.waitForFunction(() => window.__shardwild.state === 'play' && window.__shardwild.P.cls === 'archer');
  await frames(page, 3);
  const striderAfter = await page.evaluate(() => ({
    inv: window.__shardwild.P.inv.map(it => it && it.name),
    wind: window.__shardwild.chars[1].inv.indexOf('Elixir of Wind') >= 0
  }));
  assert(striderAfter.inv.indexOf('Splintered Bow') < 0, 'archer received wizard backpack item ' + JSON.stringify(striderAfter));
  assert(striderAfter.inv.indexOf('Elixir of Wind') >= 0 || striderAfter.wind, 'archer lost their own elixir');
  const door = await page.evaluate(() => window.__shardwild.world.vault);
  await walkOntoPortal(page, cdp, door.x, door.y);
  assert(await page.evaluate(() => window.__shardwild.place) === 'haven', 'second vault walk teleported');
  await tapEnterPortal(page);
  const again = await page.evaluate(() => window.__shardwild.world.chests[0]);
  await walkTo(page, cdp, again.x, again.y, () => window.__shardwild.vaultOpen === 0, 16);
  const shared = await page.evaluate(() => window.__shardwild.vaultItems[0]);
  assert(shared.indexOf('Splintered Bow') >= 0, 'vault item did not survive a hero switch ' + JSON.stringify(shared));
  const back = await page.evaluate(() => window.__shardwild.world.portal);
  await walkOntoPortal(page, cdp, back.x, back.y);
  assert(await page.evaluate(() => window.__shardwild.place) === 'vault', 'second exit walk teleported');
  await tapEnterPortal(page);

  const testChest = await page.evaluate(() => window.__shardwild.world.chest);
  await walkTo(page, cdp, testChest.x, testChest.y, () => window.__shardwild.chestOpen, 18);
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'test');
  await frames(page, 3);
  const testNames = await chestNames(page);
  assert(testNames.indexOf('Godslayer Staff') >= 0 && testNames.indexOf('Godslayer Bow') >= 0 && testNames.indexOf('Godslayer Blade') >= 0, 'test tab ' + testNames.join(','));
  const dim = await page.evaluate(() => window.__shardwild.slots.filter(s => s.area === 'chest').map(s => s.name + ':' + (s.dim ? 'dim' : 'ok')));
  assert(dim.some(s => s.indexOf('Godslayer Bow:ok') === 0), 'archer should be able to use the bow ' + dim.join(','));
  assert(dim.some(s => s.indexOf('Godslayer Staff:dim') === 0) && dim.some(s => s.indexOf('Godslayer Blade:dim') === 0), 'off-class godslayers should be dimmed ' + dim.join(','));
  await page.screenshot({path: path.join(ART, 'screenshot_test_weapons.png')});
  await page.evaluate(() => window.__shardwild.clearInv());
  const god = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Godslayer Bow'));
  assert(god, 'Godslayer Bow slot missing');
  await page.touchscreen.tap(god.x + god.w / 2, god.y + god.h / 2);
  await frames(page, 3);
  const armed = await page.evaluate(() => {
    const w = window.__shardwild.P.eq.weapon;
    return {name: w && w.name, shot: w && w.shot, lethal: !!(w && w.lethal), tier: w && w.tier};
  });
  assert(armed.name === 'Godslayer Bow' && armed.shot === 'star' && armed.lethal && armed.tier === 9, 'godslayer equip ' + JSON.stringify(armed));
  await walkTo(page, cdp, testChest.x + 36, testChest.y, () => !window.__shardwild.chestOpen, 12);
  // The chest sits beside the Haven beacon and a pillar. A shot from there is shoved off the beacon or dies on the pillar, so step into an open lane first.
  await page.evaluate(() => {
    const s = window.__shardwild.world.spawn;
    window.__shardwild.teleport(s.x, s.y);
  });
  await frames(page, 2);
  const beforeKills = await page.evaluate(() => window.__shardwild.P.kills);
  const foe = await page.evaluate(() => window.__shardwild.spawnFoe('colossus'));
  assert(foe && foe.max >= 3000, 'high-HP foe was not spawned ' + JSON.stringify(foe));
  await page.evaluate(() => { window.__shardwild.P.fireCd = 0; });
  await fireBurst(page, cdp);
  let after = null;
  for (let i = 0; i < 24; i++) {
    after = await page.evaluate(() => ({
      foes: window.__shardwild.foes,
      kills: window.__shardwild.P.kills,
      shots: window.__shardwild.projectiles.filter(s => s.shape === 'star').length
    }));
    if (!after.foes.some(e => e.name.indexOf('Colossus') >= 0)) break;
    await frames(page, 2);
  }
  assert(!after.foes.some(e => e.name.indexOf('Colossus') >= 0), 'colossus survived a godslayer hit ' + JSON.stringify(after));
  assert(after.kills === beforeKills + 1, 'expected a single killing blow, kills ' + beforeKills + ' -> ' + after.kills);

  const godRates = await page.evaluate(() => window.__shardwild.testWeapons);
  assert(godRates.length === 3, 'expected three godslayers ' + JSON.stringify(godRates));
  for (const w of godRates) {
    assert(w.test && w.lethal, w.name + ' left the test-chest lethal set ' + JSON.stringify(w));
    assert(Math.abs(w.rate - 0.6) < 1e-6, w.name + ' fire rate should be 3x the old 0.2, got ' + w.rate);
  }
  const burst = await page.evaluate(() => {
    window.__shardwild.P.fireCd = 0;
    return {aim: window.__shardwild.layout.aim, shots: window.__shardwild.shotsFired, rate: window.__shardwild.P.eq.weapon.rate};
  });
  assert(Math.abs(burst.rate - 0.6) < 1e-6, 'equipped godslayer rate ' + burst.rate);
  // Old rate 0.2 fires once in this window (next shot ~2.4s). 0.6 should land at least twice.
  await holdTouch(cdp, page, burst.aim.x, burst.aim.y, 46, -8, 1600, async () => {
    await page.waitForTimeout(320);
    const stars = await page.evaluate(() => window.__shardwild.projectiles.filter(s => s.shape === 'star').length);
    assert(stars > 0, 'godslayer star was not on screen');
    await page.screenshot({path: path.join(ART, 'screenshot_godslayer_firing.png')});
  });
  const fired = await page.evaluate(() => window.__shardwild.shotsFired) - burst.shots;
  assert(fired >= 2 && fired <= 6, 'godslayer fired ' + fired + ' times in ~1.9s; expected the faster 0.6 rate');

  await tapTag(page, r => r.tag === 'char-select');
  await page.waitForFunction(() => window.__shardwild.state === 'title');
  await tapTag(page, r => r.tag === 'char-new');
  await tapTag(page, r => r.tag === 'class-pick' && r.tab === 'knight');
  await page.waitForFunction(() => window.__shardwild.P && window.__shardwild.P.cls === 'knight');
  await tapTag(page, r => r.tag === 'char-select');
  await page.waitForFunction(() => window.__shardwild.state === 'title');
  await tapTag(page, r => r.tag === 'char-delete' && r.slot === 2);
  await frames(page, 2);
  const confirm = await page.evaluate(() => window.__shardwild.ui.filter(r => r.tag === 'char-confirm' || r.tag === 'char-cancel'));
  assert(confirm.length === 2 && confirm.every(b => b.w >= 44 && b.h >= 40), 'confirm buttons ' + JSON.stringify(confirm));
  await tapTag(page, r => r.tag === 'char-cancel');
  await frames(page, 2);
  assert(await page.evaluate(() => window.__shardwild.chars[2] && window.__shardwild.chars[2].cls === 'knight'), 'cancel deleted the hero');
  await tapTag(page, r => r.tag === 'char-delete' && r.slot === 2);
  await tapTag(page, r => r.tag === 'char-confirm');
  await frames(page, 3);
  const afterDelete = await page.evaluate(() => window.__shardwild.chars);
  assert(!afterDelete[2], 'knight was not deleted ' + JSON.stringify(afterDelete));
  assert(afterDelete[0] && afterDelete[0].cls === 'wizard' && afterDelete[1] && afterDelete[1].cls === 'archer', 'delete removed another hero ' + JSON.stringify(afterDelete));

  await page.evaluate(() => {
    localStorage.removeItem('shardwild_chars_v1');
    localStorage.setItem('shardwild_save_v1', JSON.stringify({
      cls: 'bulwark', lvl: 7, xp: 4, xpTotal: 40,
      stats: {hp: 220, mp: 80, att: 14, def: 8, spd: 11, dex: 11, vit: 15, wis: 8},
      eq: {
        ability: {id: 3, kind: 'ability', cls: 'bulwark', tier: 0, name: 'Splintered Seal', power: 8, fx: {stun: 2.5, bossStun: 1}},
        ring: {id: 9, kind: 'ring', tier: 3, name: 'Garnet Band', st: {def: 4}}
      },
      inv: [{id: 11, kind: 'ring', tier: 8, name: 'Tidepearl', st: {hp: 20, spd: 2, def: 1}, immune: ['slow'], dungeonUt: true, spr: 'tidepearl'}, {id: 12, kind: 'ring', tier: 8, stat: 'hp', name: 'Ring of the Undying', st: {hp: 100}}, {id: 13, kind: 'ring', tier: 8, name: 'Ring of the Gale'}, null, null, null, null, null],
      beacons: ['haven'], seen: [], explored: {}, hpPots: 1, mpPots: 1
    }));
  });
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => window.__shardwild && window.__shardwild.state === 'title');
  const migrated = await page.evaluate(() => {
    const chars = window.__shardwild.chars;
    const raw = JSON.parse(localStorage.getItem('shardwild_chars_v1') || 'null');
    return {chars, slot: raw && raw.slots && raw.slots[0] && raw.slots[0].lvl};
  });
  assert(migrated.chars[0] && migrated.chars[0].cls === 'knight' && migrated.chars[0].lvl === 7, 'old Bulwark save was not migrated to Knight ' + JSON.stringify(migrated));
  const kept = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('shardwild_chars_v1') || 'null');
    const s = raw && raw.slots && raw.slots[0];
    return s && s.eq && s.eq.ability ? {cls: s.cls, name: s.eq.ability.name, ab: s.eq.ability.cls} : null;
  });
  assert(kept && kept.cls === 'knight' && kept.ab === 'knight' && kept.name === 'Splintered Shield', 'old Seal was not migrated ' + JSON.stringify(kept));
  const ringMig = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('shardwild_chars_v1') || 'null');
    const s = raw && raw.slots && raw.slots[0];
    return {
      ring: s && s.eq && s.eq.ring,
      pearl: s && s.inv && s.inv[0],
      undying: s && s.inv && s.inv[1],
      gale: s && s.inv && s.inv[2]
    };
  });
  assert(ringMig.ring && ringMig.ring.stat === 'def' && ringMig.ring.name === 'Ring of Superior Defense' && ringMig.ring.st.def === 4, 'old band was not migrated ' + JSON.stringify(ringMig.ring));
  assert(ringMig.pearl && ringMig.pearl.name === 'Tidepearl' && ringMig.pearl.st.spd === 2 && !ringMig.pearl.stat, 'Tidepearl was rewritten ' + JSON.stringify(ringMig.pearl));
  assert(ringMig.undying && ringMig.undying.tier === 7 && ringMig.undying.stat === 'hp' && ringMig.undying.name === 'Ring of Mythic Health' && ringMig.undying.st.hp === 80, 'UT health ring was not migrated ' + JSON.stringify(ringMig.undying));
  assert(ringMig.gale && ringMig.gale.tier === 7 && ringMig.gale.stat === 'spd' && ringMig.gale.name === 'Ring of Mythic Speed' && ringMig.gale.st.spd === 7, 'UT speed ring was not migrated ' + JSON.stringify(ringMig.gale));
  assert(migrated.slot === 7, 'roster did not persist the migrated hero');
}

async function homeButtonAndAim(page, cdp) {
  const info = await page.evaluate(() => {
    const sw = window.__shardwild;
    const home = sw.ui.find(r => r.tag === 'haven');
    return {
      home,
      place: sw.place,
      L: sw.layout,
      buttons: sw.ui.filter(r => r.kind === 'button' && r.tag !== 'haven'),
      slots: sw.ui.filter(r => r.kind === 'slot'),
      mm: sw.ui.find(r => r.tag === 'minimap')
    };
  });
  assert(info.place === 'realm', 'home button check should start in the realm');
  assert(info.home && info.home.w >= 56 && info.home.h >= 56, 'home touch target ' + JSON.stringify(info.home));
  const home = info.home;
  const play = info.L.play, panel = info.L.panel, aim = info.L.aim, stickR = info.L.stickR;
  const hc = {x: home.x + home.w / 2, y: home.y + home.h / 2};
  assert(hc.x > play.w * 0.7 && hc.y > play.h * 0.45, 'home button is not in the right-thumb area ' + JSON.stringify(home));
  assert(home.x >= play.x && home.y >= play.y, 'home button left the playfield');
  assert(home.x + home.w <= panel.x - 4, 'home button crowds the inventory panel ' + JSON.stringify({home, panel}));
  assert(home.y + home.h <= aim.y - stickR + 1, 'Haven is not above the aim stick ' + JSON.stringify({home, aim, stickR}));
  assert(Math.abs(hc.x - aim.x) < home.w * 0.45, 'Haven should sit above the aim stick, not beside it');
  const dist = Math.hypot(hc.x - aim.x, hc.y - aim.y);
  assert(dist < stickR + home.w / 2 + 80, 'home button is far from the aim stick ' + dist);
  assert(!circleHitsRect(aim.x, aim.y, stickR + 6, home), 'home button overlaps the aim stick ' + JSON.stringify({home, aim, stickR, dist}));
  assert(info.mm && !rectsOverlap(home, info.mm), 'home button overlaps the minimap');
  for (const s of info.slots) assert(!rectsOverlap(home, s), 'home button overlaps an inventory slot ' + JSON.stringify(s));
  for (const b of info.buttons) assert(!rectsOverlap(home, b), 'home button overlaps ' + (b.tag || b.kind) + ' ' + JSON.stringify(b));

  const sx = aim.x + (hc.x - aim.x) * 0.55;
  const sy = aim.y + (hc.y - aim.y) * 0.55;
  assert(sx < home.x || sx > home.x + home.w || sy < home.y || sy > home.y + home.h, 'aim sample landed on the home button');
  await frames(page, 3);
  await page.screenshot({path: path.join(ART, 'screenshot_home_button.png')});

  const shots0 = await page.evaluate(() => window.__shardwild.shotsFired);
  await nudge(cdp, page, sx, sy, aim.x - sx, aim.y - sy);
  const aimed = await page.evaluate(() => ({
    aiming: window.__shardwild.aiming,
    shots: window.__shardwild.shotsFired,
    place: window.__shardwild.place
  }));
  assert(aimed.place === 'realm', 'aim gesture left the realm');
  assert(!aimed.aiming, 'aim stick stayed down after release');
  assert(aimed.shots > shots0, 'aim stick near the home button did not fire ' + JSON.stringify(aimed));

  const beforeTap = await page.evaluate(() => ({
    shots: window.__shardwild.shotsFired,
    aiming: window.__shardwild.aiming,
    x: window.__shardwild.P.x,
    y: window.__shardwild.P.y
  }));
  await tapAt(cdp, page, hc.x, hc.y);
  const afterTap = await page.evaluate(() => ({
    shots: window.__shardwild.shotsFired,
    aiming: window.__shardwild.aiming,
    place: window.__shardwild.place,
    chest: !!window.__shardwild.world.chest,
    x: window.__shardwild.P.x,
    y: window.__shardwild.P.y
  }));
  assert(afterTap.place === 'haven' && afterTap.chest, 'home button did not return to the Haven ' + JSON.stringify(afterTap));
  assert(Math.hypot(afterTap.x - beforeTap.x, afterTap.y - beforeTap.y) > 40, 'home tap did not move the player');
  assert(afterTap.shots === beforeTap.shots, 'home tap fired a shot ' + JSON.stringify({beforeTap, afterTap}));
  assert(!afterTap.aiming, 'home tap started the aim stick');
}

async function tideclawAndStatus(page, cdp) {
  const cont = await page.evaluate(() => window.__shardwild.ui.find(r => r.tag === 'char-continue' || r.tag === 'char-play'));
  assert(cont, 'no hero to continue into the dungeon check');
  await page.touchscreen.tap(cont.x + cont.w / 2, cont.y + cont.h / 2);
  await page.waitForFunction(() => window.__shardwild.state === 'play');
  await frames(page, 4);
  const chest = await page.evaluate(() => window.__shardwild.world.chest);
  await walkTo(page, cdp, chest.x, chest.y, () => window.__shardwild.chestOpen, 20);
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'pots');
  await frames(page, 3);
  let keyNames = await chestNames(page);
  for (let i = 0; i < 4 && keyNames.indexOf('Tideclaw Burrow Key') < 0; i++) {
    await tapTag(page, r => r.tag === 'chest-next');
    keyNames = await chestNames(page);
  }
  assert(keyNames.indexOf('Tideclaw Burrow Key') >= 0, 'Keys tab ' + keyNames.join(','));
  await page.screenshot({path: path.join(ART, 'screenshot_test_chest_keys.png')});
  const keySlot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Tideclaw Burrow Key'));
  assert(keySlot, 'Tideclaw key slot missing');
  await page.touchscreen.tap(keySlot.x + keySlot.w / 2, keySlot.y + keySlot.h / 2);
  await frames(page, 3);
  assert(await page.evaluate(() => window.__shardwild.P.inv.some(it => it && it.kind === 'dungeonkey')), 'key was not copied into the backpack');

  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'archer');
  let bow = null;
  for (let i = 0; i < 8 && !bow; i++) {
    bow = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Starforged Bow'));
    if (!bow) await tapTag(page, r => r.tag === 'chest-next');
  }
  assert(bow, 'Starforged Bow missing from the chest');
  await longPress(cdp, page, bow.x + bow.w / 2, bow.y + bow.h / 2);
  const chestTip = await page.evaluate(() => ({name: window.__shardwild.tooltip, lines: window.__shardwild.tooltipLines}));
  assert(chestTip.name === 'Starforged Bow', 'chest tooltip ' + chestTip.name);
  assert(chestTip.lines.some(l => /Slowed for 1\.5s/.test(l)), 'chest tooltip lines ' + chestTip.lines.join(' | '));
  await page.screenshot({path: path.join(ART, 'screenshot_status_tooltip.png')});
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'all');

  const seal = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'eq' && s.slot === 'ability'));
  assert(seal, 'equipped ability missing');
  await longPress(cdp, page, seal.x + seal.w / 2, seal.y + seal.h / 2);
  const invTip = await page.evaluate(() => window.__shardwild.tooltipLines);
  assert(invTip.some(l => /Stunned/.test(l)), 'inventory tooltip ' + invTip.join(' | '));

  await walkTo(page, cdp, chest.x + 40, chest.y, () => !window.__shardwild.chestOpen, 12);
  const status = await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.clearFoes();
    const home = sw.world.spawn;
    sw.teleport(home.x - 48, home.y);
    sw.P.invuln = 3;
    sw.P.eq.weapon = sw.makeItem({k: 'weapon', w: 'bow', t: 6});
    sw.P.aim = 0;
    sw.P.fireCd = 0;
    sw.spawnAt('ogre', sw.P.x + 18, sw.P.y, 2);
    sw.P.mp = 200;
    sw.P.abCd = 0;
    sw.P.aim = 0;
    sw.useAbility();
    sw.fireOnce();
    sw.pump(2);
    const hit = sw.foes.find(f => f.type === 'ogre');
    sw.P.invuln = 0;
    sw.P.para = 0;
    sw.debugStatus({para: 1.5});
    sw.pump(1);
    const para = sw.P.para;
    sw.holdKey('KeyD', true);
    const x0 = sw.P.x;
    sw.pump(6);
    const moved = sw.P.x - x0;
    sw.holdKey('KeyD', false);
    sw.P.para = 0;
    sw.P.slow = 0;
    sw.P.eq.ring = sw.makeItem({k: 'tidepearl'});
    sw.debugStatus({slow: 2});
    sw.pump(1);
    const slowed = sw.P.slow;
    sw.P.eq.ring = null;
    sw.clearFoes();
    return {slow: hit && hit.slow, para, moved, slowed, weapon: sw.P.eq.weapon && sw.P.eq.weapon.name};
  });
  assert(status.slow > 0.4, 'bow did not slow the ogre ' + JSON.stringify(status));
  assert(status.para > 0.8, 'paralyze shot did not land ' + JSON.stringify(status));
  assert(status.moved < 1, 'paralyzed hero still walked ' + JSON.stringify(status));
  assert(status.slowed === 0, 'Tidepearl did not block Slowed ' + JSON.stringify(status));

  await page.evaluate(() => window.__shardwild.enterRealm());
  await frames(page, 3);
  const keyInv = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Tideclaw Burrow Key'));
  assert(keyInv, 'key left the backpack before it was used');
  await page.touchscreen.tap(keyInv.x + keyInv.w / 2, keyInv.y + keyInv.h / 2);
  await page.waitForFunction(() => window.__shardwild.ui.some(r => r.tag === 'portal-enter'), {timeout: 4000});
  assert(await page.evaluate(() => window.__shardwild.place) === 'realm', 'the dungeon key teleported without Enter');
  await tapEnterPortal(page);
  await page.waitForFunction(() => window.__shardwild.place === 'dungeon', {timeout: 4000});
  await frames(page, 4);
  const inside = await page.evaluate(() => ({
    place: window.__shardwild.place,
    name: window.__shardwild.world.dname,
    solid: window.__shardwild.blocked(window.__shardwild.P.x, window.__shardwild.P.y),
    foes: window.__shardwild.foes.filter(f => !f.boss).length,
    boss: window.__shardwild.foes.some(f => f.dungeonBoss)
  }));
  assert(inside.place === 'dungeon' && inside.name === 'Tideclaw Burrow', JSON.stringify(inside));
  assert(!inside.solid && inside.foes >= 4 && inside.boss, 'dungeon layout ' + JSON.stringify(inside));
  await page.evaluate(() => {
    const sw = window.__shardwild;
    const w = sw.world;
    const px = Math.floor(sw.P.x / 8), py = Math.floor(sw.P.y / 8);
    let spot = null;
    for (let r = 2; r < 22 && !spot; r++) {
      for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = px + dx, y = py + dy;
        if (x < 2 || y < 4 || x >= w.w - 2 || y >= w.h - 2) continue;
        if (w.tiles[y * w.w + x] !== 30) continue;
        let wall = false;
        for (let k = 1; k <= 3; k++) if (w.tiles[(y - k) * w.w + x] === 31) wall = true;
        if (!wall) continue;
        const wx = (x + 0.5) * 8, wy = (y + 0.5) * 8;
        if (sw.blocked(wx, wy)) continue;
        spot = {x: wx, y: wy};
      }
    }
    if (spot) sw.teleport(spot.x, spot.y);
  });
  await frames(page, 2);
  assert(!(await page.evaluate(() => window.__shardwild.ui.some(r => r.tag === 'char-select'))), 'Heroes button is visible in the dungeon');
  const denSelect = await page.evaluate(() => { window.__shardwild.openCharSelect(); return {state: window.__shardwild.state, place: window.__shardwild.place}; });
  assert(denSelect.state === 'play' && denSelect.place === 'dungeon', 'character select opened from the dungeon ' + JSON.stringify(denSelect));
  await page.screenshot({path: path.join(ART, 'screenshot_dungeon.png')});
  await tapTag(page, r => r.tag === 'haven');
  await page.waitForFunction(() => window.__shardwild.place === 'haven');
  assert(await page.evaluate(() => window.__shardwild.place === 'haven' && !!window.__shardwild.world.chest), 'Haven button did not leave the dungeon');

  const again = await page.evaluate(() => window.__shardwild.world.chest);
  await walkTo(page, cdp, again.x, again.y, () => window.__shardwild.chestOpen, 18);
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'pots');
  let key2 = null;
  for (let i = 0; i < 4 && !key2; i++) {
    key2 = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Tideclaw Burrow Key'));
    if (!key2) await tapTag(page, r => r.tag === 'chest-next');
  }
  assert(key2, 'second key missing');
  await page.touchscreen.tap(key2.x + key2.w / 2, key2.y + key2.h / 2);
  await frames(page, 2);
  await walkTo(page, cdp, again.x + 36, again.y, () => !window.__shardwild.chestOpen, 12);
  await page.evaluate(() => window.__shardwild.enterRealm());
  await frames(page, 2);
  const keyInv2 = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Tideclaw Burrow Key'));
  assert(keyInv2, 'second key was not in the backpack');
  await page.touchscreen.tap(keyInv2.x + keyInv2.w / 2, keyInv2.y + keyInv2.h / 2);
  await page.waitForFunction(() => window.__shardwild.ui.some(r => r.tag === 'portal-enter'), {timeout: 4000});
  assert(await page.evaluate(() => window.__shardwild.place) === 'realm', 'the second key teleported without Enter');
  await tapEnterPortal(page);
  await page.waitForFunction(() => window.__shardwild.place === 'dungeon', {timeout: 4000});
  await frames(page, 3);
  await page.evaluate(() => {
    const sw = window.__shardwild;
    const boss = sw.foes.find(f => f.dungeonBoss);
    sw.teleport(boss.x, boss.y + 28);
    sw.P.invuln = 8;
  });
  await frames(page, 4);
  await page.screenshot({path: path.join(ART, 'screenshot_dungeon_boss.png')});
  const killed = await page.evaluate(() => {
    const sw = window.__shardwild;
    const boss = sw.foes.find(f => f.dungeonBoss);
    sw.P.eq.weapon = sw.makeItem({k: 'test', w: 'sword'});
    sw.P.fireCd = 0;
    sw.P.aim = Math.atan2(boss.y - sw.P.y, boss.x - sw.P.x);
    sw.fireOnce();
    sw.pump(10);
    return {
      alive: sw.foes.some(f => f.dungeonBoss),
      exit: !!(sw.world.exitOpen),
      bag: sw.bags[0] ? sw.bags[0].items.map(it => ({name: it.name, tier: it.tier, kind: it.kind})) : []
    };
  });
  assert(!killed.alive && killed.exit, 'boss did not fall ' + JSON.stringify(killed));
  assert(killed.bag.length > 0, 'boss left no loot');
  assert(killed.bag.every(it => it.kind !== 'mastery' && it.name.indexOf('Godslayer') < 0), 'test loot in the den ' + JSON.stringify(killed.bag));
  assert(killed.bag.some(it => (it.tier >= 2 && it.tier <= 4) || it.name === 'Tidepearl'), 'loot was not early-dungeon gear ' + JSON.stringify(killed.bag));
  await page.evaluate(() => {
    const sw = window.__shardwild;
    const bag = sw.bags[0];
    sw.teleport(bag.x, bag.y);
  });
  await frames(page, 3);
  const loot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'bag' && s.name));
  assert(loot, 'loot bag did not open');
  await page.touchscreen.tap(loot.x + loot.w / 2, loot.y + loot.h / 2);
  await frames(page, 3);
  const taken = await page.evaluate(() => {
    const sw = window.__shardwild;
    return {
      inv: sw.P.inv.filter(Boolean).map(it => it.name),
      ring: sw.P.eq.ring && sw.P.eq.ring.name,
      armor: sw.P.eq.armor && sw.P.eq.armor.name,
      ability: sw.P.eq.ability && sw.P.eq.ability.name,
      weapon: sw.P.eq.weapon && sw.P.eq.weapon.name,
      bag: sw.bags[0] ? sw.bags[0].n : 0
    };
  });
  // A clear upgrade equips itself, so armor or a ring can leave the bag without sitting in the backpack.
  const took = taken.inv.length > 0 || !!taken.ring || (taken.weapon && taken.weapon.indexOf('Godslayer') < 0) || (taken.armor && taken.armor.indexOf('Splintered') < 0);
  assert(took, 'did not take dungeon loot ' + JSON.stringify(taken));
  await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.teleport(sw.world.exit.x, sw.world.exit.y);
    sw.pump(6);
  });
  await frames(page, 3);
  assert(await page.evaluate(() => window.__shardwild.place) === 'dungeon', 'standing on the dungeon exit teleported');
  await tapEnterPortal(page);
  assert(await page.evaluate(() => window.__shardwild.place === 'haven'), 'exit portal did not return to the Haven');
  const fpsDen = await page.evaluate(() => window.__shardwild.fps);
  assert(fpsDen > 45, 'fps through the dungeon: ' + fpsDen);
}

async function v12Coverage(page, cdp) {
  const OLD = [4, 9, 15, 5];
  const density = await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.enterRealm();
    sw.P.invuln = 90;
    const info = sw.spawnInfo();
    const filled = [];
    for (let z = 0; z < 4; z++) {
      const spot = sw.zoneSpot(z);
      if (!spot) { filled.push({z, error: 'no spot'}); continue; }
      sw.teleport(spot.x, spot.y);
      sw.clearFoes();
      sw.P.invuln = 90;
      let best = 0;
      const seen = {};
      for (let i = 0; i < 18; i++) {
        sw.pump(15);
        const here = sw.foes.filter(f => !f.boss && f.zone === z);
        best = Math.max(best, here.length);
        for (const f of here) seen[f.type] = 1;
      }
      filled.push({z, best, types: Object.keys(seen), cap: info[z].cap});
    }
    return {info, filled};
  });
  assert(density.info.length >= 4, 'spawn info ' + JSON.stringify(density.info));
  for (let z = 0; z < 4; z++) {
    const row = density.info[z];
    const lo = Math.ceil(OLD[z] * 1.5), hi = OLD[z] * 2;
    assert(row.cap >= lo && row.cap <= hi, row.name + ' cap ' + row.cap + ' not about 1.5-2x ' + OLD[z]);
    assert(row.types.length >= (z === 3 ? 8 : 6), row.name + ' types ' + row.types.join(','));
    if (z === 0) assert(row.cap <= density.info[1].cap && row.every >= density.info[1].every, 'shore is not the gentlest ' + JSON.stringify(row));
    if (z === 3) assert(row.elite === 0, 'Godlands elites ' + JSON.stringify(row));
    const got = density.filled[z];
    assert(!got.error && got.best >= Math.min(row.cap, OLD[z] + 2), row.name + ' did not fill ' + JSON.stringify(got));
  }
  const packs = [
    [0, ['gull', 'slime', 'hermit', 'jelly'], 'screenshot_enemies_shore.png'],
    [1, ['dire', 'treant', 'bandit', 'moss'], 'screenshot_enemies_greenmarch.png'],
    [2, ['cinder', 'wraith', 'beetle', 'hound'], 'screenshot_enemies_ashen.png'],
    [3, ['titan', 'voidkeeper', 'idol', 'serpent'], 'screenshot_enemies_godlands.png']
  ];
  for (const [z, types, file] of packs) {
    const spawned = await page.evaluate(({z, types}) => {
      const sw = window.__shardwild;
      const spot = sw.zoneSpot(z);
      sw.teleport(spot.x, spot.y);
      sw.clearFoes();
      sw.P.invuln = 30;
      const made = types.map((type, i) => sw.spawnAt(type, spot.x + (i - 1.5) * 28, spot.y + 10, z));
      return {zone: sw.zoneAt(sw.P.x, sw.P.y), made};
    }, {z, types});
    assert(spawned.zone === z && spawned.made.every(Boolean), 'new foes ' + file + ' ' + JSON.stringify(spawned));
    await frames(page, 4);
    await page.screenshot({path: path.join(ART, file)});
  }

  const shapes = await page.evaluate(() => {
    const sw = window.__shardwild;
    const mask = (k) => sw.spriteInfo(k, 4).mask;
    const weapons = ['staff', 'bow', 'sword'].map(mask);
    const armor = ['robe', 'leather', 'heavy'].map(mask);
    const abil = ['spell', 'quiver', 'shield'].map(mask);
    const ring = mask('ring');
    return {
      weapons: new Set(weapons).size,
      armor: new Set(armor).size,
      abil: new Set(abil).size,
      ringDistinct: weapons.concat(armor, abil).every(m => m !== ring)
    };
  });
  assert(shapes.weapons === 3 && shapes.armor === 3 && shapes.abil === 3 && shapes.ringDistinct, 'class silhouettes ' + JSON.stringify(shapes));
  const classes = [
    ['wizard', 'staff', 'robe', 'screenshot_gear_pyro.png'],
    ['archer', 'bow', 'leather', 'screenshot_gear_strider.png'],
    ['knight', 'sword', 'heavy', 'screenshot_gear_bulwark.png']
  ];
  for (const [cls, w, a, file] of classes) {
    await page.evaluate(({cls, w, a}) => {
      const sw = window.__shardwild;
      sw.enterHub();
      sw.clearBags();
      sw.P.eq.weapon = sw.makeItem({k: 'weapon', w, t: 7});
      sw.P.eq.ability = sw.makeItem({k: 'ability', cls, t: 7});
      sw.P.eq.armor = sw.makeItem({k: 'armor', a, t: 7});
      sw.P.eq.ring = sw.makeItem({k: 'ring', t: 7});
      sw.clearInv();
      sw.grant({k: 'weapon', w, t: 0});
      sw.grant({k: 'weapon', w, t: 8});
      if (cls === 'wizard') sw.grant({k: 'tidepearl'});
      if (cls === 'archer') sw.grant({k: 'test', w});
    }, {cls, w, a});
    await frames(page, 3);
    await page.screenshot({path: path.join(ART, file)});
  }

  const layouts = [];
  for (const seed of [101, 202]) {
    await page.evaluate(s => window.__shardwild.enterDungeon('tideclaw', s), seed);
    await frames(page, 3);
    const sig = await page.evaluate(() => {
      const sw = window.__shardwild;
      const CELL = 16;
      for (const r of sw.world.rooms || []) {
        for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) {
          sw.P.explored['d:' + ((x / CELL) | 0) + ',' + ((y / CELL) | 0)] = 1;
        }
      }
      return {
        sig: sw.world.layoutSig,
        rooms: sw.world.roomCount,
        path: sw.world.pathRooms,
        place: sw.place,
        blocked: sw.blocked(sw.P.x, sw.P.y),
        boss: sw.foes.some(f => f.dungeonBoss),
        foes: sw.foes.filter(f => !f.boss).length
      };
    });
    assert(sig.place === 'dungeon' && !sig.blocked && sig.boss && sig.foes >= 4, 'dungeon run ' + JSON.stringify(sig));
    assert(sig.rooms >= 10 && sig.rooms <= 18 && sig.path >= 8 && sig.path <= 14, 'room counts ' + JSON.stringify(sig));
    layouts.push(sig.sig);
    await tapTag(page, r => r.tag === 'minimap');
    await frames(page, 2);
    await page.screenshot({path: path.join(ART, seed === 101 ? 'screenshot_dungeon_map_a.png' : 'screenshot_dungeon_map_b.png')});
    await tapTag(page, r => r.tag === 'map-close');
  }
  assert(layouts[0] && layouts[1] && layouts[0] !== layouts[1], 'two dungeon entries matched ' + layouts.join(' == '));
  await page.evaluate(() => window.__shardwild.enterHub());
  await frames(page, 4);
  const crowd = await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.enterRealm();
    const spot = sw.zoneSpot(2);
    sw.teleport(spot.x, spot.y);
    sw.P.invuln = 40;
    for (let i = 0; i < 12; i++) sw.pump(10);
    return sw.foes.filter(f => !f.boss).length;
  });
  assert(crowd >= 12, 'ashen crowd ' + crowd);
  await frames(page, 8);
  await page.waitForTimeout(700);
  const crowdedFps = await page.evaluate(() => window.__shardwild.fps);
  assert(crowdedFps > 50, 'fps in a crowded region: ' + crowdedFps);
  console.log('v12 crowd=' + crowd + ' fps=' + crowdedFps.toFixed(1));
}

function colorDist(a, b) {
  const dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

async function terrainRegionsAndHeroes(page) {
  const hidden = await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.clearFoes();
    sw.P.invuln = 60;
    const before = {state: sw.state, place: sw.place};
    sw.openCharSelect();
    return {
      before,
      after: {state: sw.state, place: sw.place},
      heroes: sw.ui.filter(r => r.tag === 'char-select')
    };
  });
  assert(hidden.before.place === 'realm', 'terrain check left the realm ' + JSON.stringify(hidden));
  assert(!hidden.heroes.length, 'Heroes button is visible in the overworld ' + JSON.stringify(hidden.heroes));
  assert(hidden.after.state === 'play' && hidden.after.place === 'realm', 'character select opened from the overworld ' + JSON.stringify(hidden));
  await frames(page, 4);
  await page.screenshot({path: path.join(ART, 'screenshot_hud_overworld.png')});

  const report = await page.evaluate(() => window.__shardwild.sampleTerrain());
  assert(report && report.w === 1200 && report.h === 1200, 'terrain sample missing ' + JSON.stringify(report && {w: report.w, h: report.h}));
  const f = report.frac;
  assert(f['-1'] > 0.18 && f['-1'] < 0.42, 'water band ' + f['-1']);
  assert(f['0'] > 0.16 && f['0'] < 0.40, 'shore band ' + f['0']);
  assert(f['1'] > 0.12 && f['1'] < 0.34, 'greenmarch band ' + f['1']);
  assert(f['2'] > 0.07 && f['2'] < 0.26, 'ashen band ' + f['2']);
  assert(f['3'] > 0.035 && f['3'] < 0.16, 'godlands band ' + f['3']);
  assert(report.maxShare < 0.42, 'tile ' + report.maxT + ' covers ' + report.maxShare);
  assert(report.checks.length === 8 && report.checks.every(c => c.worldOk && c.miniOk), 'chunk/minimap mismatch ' + JSON.stringify(report.checks));
  assert(report.checks.slice(0, 4).every(c => c.zone === -1 && c.tile === 0), 'corners are not ocean ' + JSON.stringify(report.checks.slice(0, 4)));
  const L = report.looks;
  for (const k of ['water', 'wet', 'sand', 'grass', 'ash', 'rock']) assert(L[k].n >= 12, k + ' look sample ' + L[k].n);
  assert(L.water.b > L.water.r + 40 && L.water.b > L.water.g, 'water is not blue ' + JSON.stringify(L.water));
  assert(L.sand.r > 180 && L.sand.g > 150 && L.sand.r > L.sand.b + 30, 'sand is not a beach ' + JSON.stringify(L.sand));
  assert(L.wet.r > 150 && L.wet.g > 120 && L.wet.r > L.wet.b + 30 && L.sand.r > L.wet.r + 15, 'wet sand is not a shoreline ' + JSON.stringify({wet: L.wet, sand: L.sand}));
  assert(L.grass.g > L.grass.r + 25 && L.grass.g > L.grass.b + 25, 'greenmarch is not green ' + JSON.stringify(L.grass));
  assert(L.ash.r > 70 && L.ash.r < 150 && Math.abs(L.ash.r - L.ash.g) < 28 && L.ash.r > L.ash.b + 8 && L.ash.red < 0.08, 'ashen is a red fill ' + JSON.stringify(L.ash));
  assert(L.rock.r > 125 && L.rock.g > 125 && L.rock.b > 130 && Math.abs(L.rock.r - L.rock.g) < 25 && L.rock.b + 20 > L.rock.g, 'godlands is not pale stone ' + JSON.stringify(L.rock));
  for (const [a, b] of [['sand', 'grass'], ['grass', 'ash'], ['ash', 'rock'], ['sand', 'ash'], ['grass', 'rock'], ['water', 'sand']]) {
    assert(colorDist(L[a], L[b]) > 40, a + ' and ' + b + ' are too similar ' + colorDist(L[a], L[b]).toFixed(1));
  }

  await page.evaluate(() => {
    const sw = window.__shardwild;
    const w = sw.world;
    for (let y = 0; y < w.h; y += 16) for (let x = 0; x < w.w; x += 16) sw.P.explored['r:' + ((x / 16) | 0) + ',' + ((y / 16) | 0)] = 1;
  });
  await tapTag(page, r => r.tag === 'minimap');
  await page.waitForFunction(() => window.__shardwild.mapOpen);
  await frames(page, 3);
  await page.screenshot({path: path.join(ART, 'screenshot_full_map.png')});
  await tapTag(page, r => r.tag === 'map-close');
  assert(!(await page.evaluate(() => window.__shardwild.mapOpen)), 'map stayed open after the region survey');

  const stops = [
    ['shore', 2, 'screenshot_ground_saltmarsh.png'],
    ['green', 3, 'screenshot_ground_greenmarch.png'],
    ['ashen', 4, 'screenshot_ground_ashen.png'],
    ['star', 5, 'screenshot_ground_godlands.png']
  ];
  for (const [id, base, file] of stops) {
    await page.evaluate(bid => {
      const sw = window.__shardwild;
      if (sw.place !== 'realm') sw.enterRealm();
      if (sw.P.beacons.indexOf(bid) < 0) sw.P.beacons.push(bid);
      sw.clearFoes();
      sw.P.invuln = 60;
    }, id);
    await tapTag(page, r => r.tag === 'minimap');
    await page.waitForFunction(() => window.__shardwild.mapOpen);
    await tapTag(page, r => r.tag === 'beacon' && r.beacon === id && r.where === 'map' && r.unlocked);
    await page.waitForFunction(() => !window.__shardwild.mapOpen);
    const stood = await page.evaluate(({id, base}) => {
      const sw = window.__shardwild;
      sw.pump(26);
      sw.clearFoes();
      const b = sw.world.beacons.find(x => x.id === id);
      const w = sw.world;
      const tx0 = Math.floor(b.x / 8), ty0 = Math.floor(b.y / 8);
      let spot = null;
      for (let r = 3; r < 48 && !spot; r++) {
        for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = tx0 + dx, y = ty0 + dy;
          if (x < 2 || y < 2 || x >= w.w - 2 || y >= w.h - 2) continue;
          const i = y * w.w + x;
          if (w.tiles[i] !== base) continue;
          const px = (x + 0.5) * 8, py = (y + 0.5) * 8;
          if (sw.blocked(px, py)) continue;
          spot = {x: px, y: py, zone: w.zone[i], tile: w.tiles[i]};
          break;
        }
      }
      if (spot) sw.teleport(spot.x, spot.y);
      sw.P.invuln = 60;
      const heroes = sw.ui.filter(r => r.tag === 'char-select');
      return {spot, zone: sw.zoneAt(sw.P.x, sw.P.y), place: sw.place, heroes: heroes.length, flash: sw.flash};
    }, {id, base});
    assert(stood.place === 'realm' && stood.spot && stood.spot.tile === base, id + ' ground ' + JSON.stringify(stood));
    assert(stood.heroes === 0, 'Heroes appeared after warping to ' + id);
    assert(stood.flash < 0.05, id + ' warp flash still up ' + stood.flash);
    await frames(page, 5);
    await page.screenshot({path: path.join(ART, file)});
  }
}

async function v14Shots(page) {
  await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.enterHub();
    sw.clearBags();
    sw.clearFoes();
    const c = sw.world.chest;
    sw.teleport(c.x, c.y);
    sw.pump(2);
  });
  await frames(page, 3);
  assert(await page.evaluate(() => window.__shardwild.chestOpen), 'v14 chest did not open');
  for (const tab of ['wizard', 'archer', 'knight']) {
    await openChestTab(page, tab);
    await frames(page, 3);
    const names = await chestNames(page);
    assert(names.some(n => n && n.indexOf('Splintered') === 0), tab + ' gear page ' + names.join(','));
    await page.screenshot({path: path.join(ART, 'screenshot_v14_chest_' + tab + '.png')});
  }
  await page.evaluate(() => {
    const sw = window.__shardwild;
    const cls = sw.P.cls;
    const w = cls === 'archer' ? 'bow' : cls === 'knight' ? 'sword' : 'staff';
    const a = cls === 'archer' ? 'leather' : cls === 'knight' ? 'heavy' : 'robe';
    sw.P.eq.weapon = sw.makeItem({k: 'weapon', w, t: 5});
    sw.P.eq.ability = sw.makeItem({k: 'ability', cls, t: 5});
    sw.P.eq.armor = sw.makeItem({k: 'armor', a, t: 5});
    sw.P.eq.ring = sw.makeItem({k: 'ring', t: 5});
    sw.clearInv();
    sw.grant({k: 'weapon', w, t: 0});
    sw.grant({k: 'weapon', w, t: 8});
    sw.grant({k: 'test', w});
    sw.teleport(sw.P.x + 48, sw.P.y);
    sw.pump(2);
  });
  await frames(page, 3);
  assert(!(await page.evaluate(() => window.__shardwild.chestOpen)), 'chest still open over the inventory shot');
  await page.screenshot({path: path.join(ART, 'screenshot_v14_inventory.png')});
  const bagCols = await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.clearBags();
    // Open Haven floor, left of the carpet, clear of the portal, fountain, and chest.
    const xs = [24, 48, 72, 96, 120, 144];
    const y = 68;
    sw.teleport(40, 124);
    const specs = [
      [{k: 'hp'}],
      [{k: 'weapon', w: 'staff', t: 2}],
      [{k: 'weapon', w: 'sword', t: 4}],
      [{k: 'elixir', stat: 'att'}],
      [{k: 'weapon', w: 'sword', t: 7}],
      [{k: 'weapon', w: 'staff', t: 8}]
    ];
    specs.forEach(s => sw.spawnBag(s));
    const bags = sw.world.bags;
    bags.forEach((b, i) => { b.x = xs[i]; b.y = y; });
    sw.pump(1);
    return bags.map(b => b.col);
  });
  assert(bagCols.join(',') === 'brown,pink,purple,cyan,blue,white', 'bag colors ' + bagCols.join(','));
  await frames(page, 4);
  const near = await page.evaluate(() => window.__shardwild.slots.some(s => s.area === 'bag'));
  assert(!near, 'loot panel opened over the bag row');
  await page.screenshot({path: path.join(ART, 'screenshot_v14_loot_bags.png')});
  await page.screenshot({path: path.join(ART, 'screenshot_v15_loot_bags.png')});
}

async function v15Shots(page) {
  await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.enterHub();
    sw.clearBags();
    sw.clearFoes();
    sw.teleport(sw.world.chest.x, sw.world.chest.y);
    sw.pump(2);
  });
  await frames(page, 3);
  const utName = {wizard: 'Hollow Crown Staff', archer: 'Kingsbane Bow', knight: "Morvane's Edge"};
  for (const tab of ['wizard', 'archer', 'knight']) {
    await openChestTab(page, tab);
    await frames(page, 2);
    const first = await chestNames(page);
    assert(first.some(n => n && n.indexOf('Splintered') === 0), tab + ' weapon page ' + first.join(','));
    await page.screenshot({path: path.join(ART, 'screenshot_v15_chest_' + tab + '_weapons.png')});
    const ut = utName[tab];
    if (!first.some(n => n === ut)) {
      await findChest(page, [ut]);
      await frames(page, 2);
      const names = await chestNames(page);
      assert(names.some(n => n === ut), tab + ' UT weapon page ' + names.join(','));
      await page.screenshot({path: path.join(ART, 'screenshot_v15_chest_' + tab + '_weapons_ut.png')});
    }
  }
  await openChestTab(page, 'wizard');
  await findChest(page, ['Splintered Spellbook']);
  await frames(page, 2);
  await page.screenshot({path: path.join(ART, 'screenshot_v15_abilities.png')});
  await findChest(page, ['Splintered Robe']);
  await frames(page, 2);
  await page.screenshot({path: path.join(ART, 'screenshot_v15_armor.png')});
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'rings');
  await findChest(page, ['Ring of Minor Health']);
  await frames(page, 2);
  await page.screenshot({path: path.join(ART, 'screenshot_v15_rings.png')});
  await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'test');
  await frames(page, 2);
  const tests = await chestNames(page);
  assert(tests.some(n => n && n.indexOf('Godslayer') === 0), 'godslayer page ' + tests.join(','));
  await page.screenshot({path: path.join(ART, 'screenshot_v15_godslayer.png')});

  await page.evaluate(() => {
    const sw = window.__shardwild;
    const cls = sw.P.cls;
    const w = cls === 'archer' ? 'bow' : cls === 'knight' ? 'sword' : 'staff';
    const a = cls === 'archer' ? 'leather' : cls === 'knight' ? 'heavy' : 'robe';
    sw.P.eq.weapon = sw.makeItem({k: 'weapon', w, t: 7});
    sw.P.eq.ability = sw.makeItem({k: 'ability', cls, t: 7});
    sw.P.eq.armor = sw.makeItem({k: 'armor', a, t: 7});
    sw.P.eq.ring = sw.makeItem({k: 'tidepearl'});
    sw.clearInv();
    sw.grant({k: 'weapon', w, t: 0});
    sw.grant({k: 'weapon', w, t: 3});
    sw.grant({k: 'weapon', w, t: 5});
    sw.grant({k: 'weapon', w, t: 8});
    sw.grant({k: 'test', w});
    sw.grant({k: 'armor', a, t: 2});
    sw.grant({k: 'ability', cls, t: 4});
    sw.grant({k: 'ring', t: 6});
    sw.teleport(sw.P.x + 64, sw.P.y);
    sw.pump(2);
  });
  await frames(page, 3);
  assert(!(await page.evaluate(() => window.__shardwild.chestOpen)), 'chest open over the v15 inventory');
  await page.screenshot({path: path.join(ART, 'screenshot_v15_inventory.png')});

  const png = await page.evaluate(() => window.__shardwild.previewSheet());
  fs.writeFileSync(path.join(ART, 'screenshot_v15_weapon_closeup.png'), Buffer.from(png.split(',')[1], 'base64'));
}

async function v16Shots(page) {
  await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.enterHub();
    sw.clearBags();
    sw.clearFoes();
    sw.teleport(sw.world.chest.x, sw.world.chest.y);
    sw.pump(2);
  });
  await frames(page, 3);
  const pages = {
    wizard: {ability: 'Splintered Spellbook', armor: 'Splintered Robe'},
    archer: {ability: 'Splintered Quiver', armor: 'Splintered Jerkin'},
    knight: {ability: 'Splintered Shield', armor: 'Splintered Plate'}
  };
  for (const tab of ['knight', 'archer', 'wizard']) {
    await openChestTab(page, tab);
    await frames(page, 2);
    const first = await chestNames(page);
    assert(first.some(n => n && n.indexOf('Splintered') === 0), tab + ' weapon page ' + first.join(','));
    await page.screenshot({path: path.join(ART, 'screenshot_v16_chest_' + tab + '_weapons.png')});
    await findChest(page, [pages[tab].ability]);
    await frames(page, 2);
    assert((await chestNames(page)).indexOf(pages[tab].ability) >= 0, tab + ' ability page missing ' + pages[tab].ability);
    await page.screenshot({path: path.join(ART, 'screenshot_v16_chest_' + tab + '_abilities.png')});
    await findChest(page, [pages[tab].armor]);
    await frames(page, 2);
    assert((await chestNames(page)).indexOf(pages[tab].armor) >= 0, tab + ' armor page missing ' + pages[tab].armor);
    await page.screenshot({path: path.join(ART, 'screenshot_v16_chest_' + tab + '_armor.png')});
  }
  await page.evaluate(() => {
    const sw = window.__shardwild;
    const cls = sw.P.cls;
    const w = cls === 'archer' ? 'bow' : cls === 'knight' ? 'sword' : 'staff';
    const a = cls === 'archer' ? 'leather' : cls === 'knight' ? 'heavy' : 'robe';
    sw.P.eq.weapon = sw.makeItem({k: 'weapon', w, t: 7});
    sw.P.eq.ability = sw.makeItem({k: 'ability', cls, t: 7});
    sw.P.eq.armor = sw.makeItem({k: 'armor', a, t: 7});
    sw.P.eq.ring = sw.makeItem({k: 'tidepearl'});
    sw.clearInv();
    sw.grant({k: 'weapon', w, t: 0});
    sw.grant({k: 'ability', cls, t: 4});
    sw.grant({k: 'armor', a, t: 2});
    sw.grant({k: 'ring', t: 6});
    sw.grant({k: 'test', w});
    sw.teleport(sw.world.spawn.x + 36, sw.world.spawn.y);
    sw.pump(3);
  });
  await frames(page, 3);
  assert(!(await page.evaluate(() => window.__shardwild.chestOpen)), 'chest open over the v16 inventory');
  await page.screenshot({path: path.join(ART, 'screenshot_v16_inventory.png')});
  await page.evaluate(() => {
    const sw = window.__shardwild;
    sw.teleport(sw.world.spawn.x, sw.world.spawn.y - 24);
  });
  await frames(page, 3);
  await page.screenshot({path: path.join(ART, 'screenshot_v16_haven_detail.png')});
  const sheet = await page.evaluate(() => window.__shardwild.previewSheet('all'));
  fs.writeFileSync(path.join(ART, 'contact_sheet_v16_items.png'), Buffer.from(sheet.split(',')[1], 'base64'));
}

async function main() {
  fs.mkdirSync(ART, {recursive: true});
  const errors = [];
  const server = serve();
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const pixel = devices['Pixel 7'];
  const browser = await chromium.launch({args: ['--no-sandbox']});
  const context = await browser.newContext({
    ...pixel,
    viewport: {width: 915, height: 412},
    screen: {width: 915, height: 412},
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  page.on('pageerror', err => errors.push('pageerror: ' + err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  const cdp = await context.newCDPSession(page);
  try {
    await page.goto('http://127.0.0.1:' + PORT + '/Shardwild/', {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.__shardwild && window.__shardwild.state === 'title' && !window.__shardwild.layout.portrait);
    const size = await page.evaluate(() => ({w: window.innerWidth, h: window.innerHeight, touch: navigator.maxTouchPoints}));
    assert(size.w > size.h, 'expected landscape, got ' + JSON.stringify(size));
    assert(size.touch > 0, 'expected touch, got ' + JSON.stringify(size));

    const sprErr = await page.evaluate(() => {
      const kinds = ['staff','bow','sword','spell','quiver','shield','robe','leather','heavy','ring'];
      const abilKind = {spell:1, quiver:1, shield:1};
      for (const k of kinds) {
        const abil = !!abilKind[k];
        const top = k === 'ring' ? 7 : abil ? 5 : 8;
        const infos = [];
        for (let t = 0; t <= top; t++) infos.push(window.__shardwild.spriteInfo(k, t));
        // v25 icons are saturated from the early tiers, and several UTs reuse the T7 silhouette with a new palette.
        for (const t of [0, 1, 2]) if (infos[t].n < 8) return k + ' T' + t + ' is empty n=' + infos[t].n;
        if (abil) {
          if (infos[5].tier !== 5) return k + ' T5 was not capped ' + infos[5].name + ' T' + infos[5].tier;
          if (infos[4].hot < 140 || infos[5].hot < 160) return k + ' T4/T5 not vivid hot=' + infos[4].hot + '/' + infos[5].hot;
          if (!(infos[5].n > infos[0].n)) return k + ' T5 is not more detailed';
          const ut = window.__shardwild.spriteInfo(k, 8);
          if (ut.tier !== 8) return k + ' UT ability missing ' + ut.name;
          const masks = [0, 2, 4, 5].map(t => infos[t].mask).concat([ut.mask]);
          if (new Set(masks).size < 2) return k + ' ability silhouettes collapsed';
        } else {
          const vivid = k === 'ring' ? [6, 7] : [6, 7, 8];
          for (const t of vivid) if (infos[t].hot < 160) return k + ' T' + t + ' not vivid hot=' + infos[t].hot + ' ' + infos[t].name;
          if (!(infos[6].n > infos[0].n && infos[7].n > infos[0].n)) return k + ' high tier is not more detailed';
          if (k === 'ring') {
            const retired = window.__shardwild.spriteInfo('ring', 8);
            if (retired.tier !== 7 || retired.name.indexOf('Mythic') < 0) return 'UT ring was not retired ' + retired.name + ' T' + retired.tier;
            for (let t = 0; t < 7; t++) if (infos[t].mask === infos[t + 1].mask) return 'ring T' + t + ' matches T' + (t + 1);
          } else {
            const masks = [0, 4, 7, 8].map(t => infos[t].mask);
            if (new Set(masks).size < 3) return k + ' T0/T4/T7/UT silhouettes collapsed';
            if (infos[7].mask === infos[8].mask && infos[7].avg === infos[8].avg) return k + ' UT copies T7';
          }
          if (infos[6].avg === infos[7].avg) return k + ' high tiers share a palette';
        }
        if (infos[0].avg === infos[1].avg || infos[1].avg === infos[2].avg) return k + ' low tiers share a palette';
        if (infos[3].avg === infos[4].avg || infos[4].avg === infos[5].avg) return k + ' mid tiers share a palette';
        if (k === 'staff' || k === 'bow' || k === 'sword') {
          const cols = [0, 4, 7, 8].map(t => infos[t].col);
          if (new Set(cols).size !== 4) return k + ' projectile colors ' + cols.join(',');
          if (infos[0].shot !== 'dot' || infos[8].shot === 'dot') return k + ' shot shape ' + infos[8].shot;
        }
      }
      const shots = ['staff','bow','sword'].map(k => window.__shardwild.spriteInfo(k, 8).shot);
      if (new Set(shots).size !== 3) return 'UT projectiles are not distinct ' + shots.join(',');
      return '';
    });
    assert(!sprErr, sprErr);

    const beforeTap = await audioOf(page);
    assert(!beforeTap.unlocked && beforeTap.state === 'none', 'audio started before a tap ' + JSON.stringify(beforeTap));
    assert(beforeTap.sfx === true && beforeTap.music === true, 'audio defaults ' + JSON.stringify(beforeTap));
    assert(beforeTap.played === 0 && beforeTap.notes === 0, 'audio played before unlock');

    const cards = await page.evaluate(() => window.__shardwild.ui.filter(r => r.kind === 'button' && r.h > 60).sort((a, b) => a.x - b.x));
    assert(cards.length >= 3, 'class cards missing');
    await page.touchscreen.tap(cards[0].x + cards[0].w / 2, cards[0].y + cards[0].h / 2);
    await page.waitForFunction(() => window.__shardwild.state === 'play');
    await frames(page, 6);

    const hudLayout = await page.evaluate(() => {
      const sw = window.__shardwild;
      const L = sw.layout;
      const ui = sw.ui;
      const haven = ui.find(r => r.tag === 'haven');
      const ability = ui.find(r => r.tag === 'ability');
      const mm = ui.find(r => r.tag === 'minimap');
      const stick = L.stickR;
      const aim = {x: L.aim.x - stick, y: L.aim.y - stick, w: stick * 2, h: stick * 2};
      const move = {x: L.move.x - stick, y: L.move.y - stick, w: stick * 2, h: stick * 2};
      return {haven, ability, mm, aim, move, panel: L.panel, play: L.play, stick, aimC: L.aim, havenC: L.haven, quick: ui.filter(r => r.tag === 'hp' || r.tag === 'mp').length};
    });
    function boxesOverlap(a, b) {
      return a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;
    }
    assert(hudLayout.haven && hudLayout.ability && hudLayout.mm, 'HUD controls missing ' + JSON.stringify(hudLayout));
    const heroesHaven = await page.evaluate(() => window.__shardwild.ui.find(r => r.tag === 'char-select'));
    assert(heroesHaven && heroesHaven.w >= 44 && heroesHaven.h >= 36, 'Heroes button missing in the Haven ' + JSON.stringify(heroesHaven));
    assert(hudLayout.quick === 0, 'HP/MP quick buttons are still on the HUD');
    assert(hudLayout.haven.w >= 72 && hudLayout.haven.h >= 72, 'Haven button is too small ' + JSON.stringify(hudLayout.haven));
    assert(hudLayout.haven.y + hudLayout.haven.h <= hudLayout.aim.y + 0.5, 'Haven is not above the aim stick ' + JSON.stringify({haven: hudLayout.haven, aim: hudLayout.aim}));
    assert(Math.abs((hudLayout.haven.x + hudLayout.haven.w / 2) - hudLayout.aimC.x) < hudLayout.haven.w * 0.45, 'Haven is beside the aim stick instead of above it');
    assert(hudLayout.aimC.x > hudLayout.play.x + hudLayout.play.w * 0.7, 'aim stick is not on the right of the playfield');
    assert(hudLayout.aim.x + hudLayout.aim.w <= hudLayout.panel.x + 0.5, 'aim stick overlaps the inventory');
    assert(hudLayout.haven.x + hudLayout.haven.w <= hudLayout.panel.x + 0.5, 'Haven overlaps the inventory');
    assert(!boxesOverlap(hudLayout.haven, hudLayout.aim), 'Haven overlaps the aim stick');
    assert(!boxesOverlap(hudLayout.haven, hudLayout.ability), 'Haven overlaps the ability button');
    assert(!boxesOverlap(hudLayout.ability, hudLayout.aim), 'ability overlaps the aim stick');
    assert(!boxesOverlap(hudLayout.haven, hudLayout.mm), 'Haven overlaps the minimap');
    assert(!boxesOverlap(hudLayout.aim, hudLayout.mm), 'aim stick overlaps the minimap');
    assert(!boxesOverlap(hudLayout.move, hudLayout.aim), 'move stick overlaps the aim stick');
    assert(hudLayout.havenC.x > hudLayout.play.w * 0.55, 'Haven is not in right-thumb reach');
    await page.screenshot({path: path.join(ART, 'screenshot_hud_layout.png')});

    const havenPress = await page.evaluate(() => ({place: window.__shardwild.place, shots: window.__shardwild.sticks.shots}));
    const havenBtn = hudLayout.haven;
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: Math.round(havenBtn.x + havenBtn.w / 2), y: Math.round(havenBtn.y + havenBtn.h / 2), id: 1, radiusX: 2, radiusY: 2, force: 1}]});
    await page.waitForTimeout(40);
    const havenDown = await page.evaluate(() => window.__shardwild.sticks);
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    await frames(page, 2);
    assert(havenPress.place === 'haven', 'HUD check left the Haven');
    assert(!havenDown.aim && !havenDown.move, 'Haven press started a stick ' + JSON.stringify(havenDown));
    assert(havenDown.shots === havenPress.shots, 'Haven press fired a shot ' + JSON.stringify({before: havenPress, down: havenDown}));

    let heard = await audioOf(page);
    assert(heard.unlocked && heard.state === 'running', 'audio context after tap ' + JSON.stringify(heard));
    const hud = await page.evaluate(() => window.__shardwild.ui);
    const mm = hud.find(r => r.tag === 'minimap');
    const au = hud.find(r => r.tag === 'audio');
    const panel = await page.evaluate(() => window.__shardwild.layout.panel);
    assert(au, 'speaker button missing');
    assert(au.y >= mm.y + mm.h - 4 && au.y <= mm.y + mm.h + 28, 'speaker not under minimap ' + JSON.stringify({au, mm}));
    assert(au.x + au.w / 2 >= mm.x && au.x + au.w / 2 <= mm.x + mm.w, 'speaker not aligned with minimap');
    assert(au.x + au.w < panel.x, 'speaker overlaps the inventory panel');

    await page.waitForTimeout(450);
    heard = await audioOf(page);
    assert(heard.notes > 0, 'haven music did not start');
    const played0 = heard.played;
    await fireBurst(page, cdp);
    heard = await audioOf(page);
    assert(heard.played > played0, 'staff shot was silent');
    const tint = await page.evaluate(() => {
      const col = window.__shardwild.spriteInfo('staff', 0).col;
      const shots = window.__shardwild.projectiles;
      return {col, shots: shots.slice(0, 6)};
    });
    assert(tint.shots.length > 0 && tint.shots.every(s => s.shape === 'dot' && s.col === tint.col), 'T0 projectile tint ' + JSON.stringify(tint));

    await tapTag(page, r => r.tag === 'audio');
    heard = await audioOf(page);
    assert(heard.sfx === true && heard.music === false, 'first toggle should drop music ' + JSON.stringify(heard));
    await tapTag(page, r => r.tag === 'audio');
    heard = await audioOf(page);
    assert(heard.sfx === false && heard.music === false, 'second toggle should mute ' + JSON.stringify(heard));
    const savedMute = await page.evaluate(() => JSON.parse(localStorage.getItem('shardwild_audio_v1') || 'null'));
    assert(savedMute && savedMute.sfx === false && savedMute.music === false, 'mute was not saved ' + JSON.stringify(savedMute));
    const mutedPlayed = heard.played;
    await fireBurst(page, cdp);
    heard = await audioOf(page);
    assert(heard.played === mutedPlayed, 'muted shot still made a sound');

    await page.reload({waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.__shardwild && window.__shardwild.state === 'title' && !window.__shardwild.layout.portrait);
    const reloaded = await audioOf(page);
    assert(!reloaded.unlocked && reloaded.state === 'none', 'reload unlocked audio ' + JSON.stringify(reloaded));
    assert(reloaded.sfx === false && reloaded.music === false, 'reload lost the mute ' + JSON.stringify(reloaded));
    const cont = await page.evaluate(() => window.__shardwild.ui.filter(r => r.kind === 'button').sort((a, b) => a.y - b.y)[0]);
    await page.touchscreen.tap(cont.x + cont.w / 2, cont.y + cont.h / 2);
    await page.waitForFunction(() => window.__shardwild.state === 'play');
    await frames(page, 4);
    heard = await audioOf(page);
    assert(heard.unlocked && heard.state === 'running' && heard.sfx === false && heard.music === false, 'continue audio ' + JSON.stringify(heard));
    await tapTag(page, r => r.tag === 'audio');
    heard = await audioOf(page);
    assert(heard.sfx === true && heard.music === true, 'third toggle should restore sound ' + JSON.stringify(heard));

    assert(await page.evaluate(() => window.__shardwild.world.isHub), 'drops should work in the Haven');
    const feet = await page.evaluate(() => ({x: window.__shardwild.P.x, y: window.__shardwild.P.y}));
    const playPt = await page.evaluate(() => {
      const p = window.__shardwild.layout.play;
      return {x: p.x + p.w * 0.4, y: p.y + 72};
    });

    const wslot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'eq' && s.slot === 'weapon'));
    assert(wslot && wslot.name, 'missing equipped weapon');
    await drag(cdp, page, wslot.x + wslot.w / 2, wslot.y + wslot.h / 2, playPt.x, playPt.y);
    const eqDrop = await page.evaluate(origin => {
      const sw = window.__shardwild;
      return {
        weapon: sw.P.eq.weapon && sw.P.eq.weapon.name,
        bags: sw.bags,
        moved: Math.hypot(sw.P.x - origin.x, sw.P.y - origin.y),
        hub: sw.world.isHub
      };
    }, feet);
    assert(eqDrop.hub && eqDrop.moved < 2, 'equip drop moved the player or left the Haven: ' + JSON.stringify(eqDrop));
    assert(!eqDrop.weapon, 'equipped weapon was not cleared: ' + JSON.stringify(eqDrop));
    assert(eqDrop.bags.length === 1 && eqDrop.bags[0].items.length === 1 && eqDrop.bags[0].items[0].name === wslot.name, 'weapon did not drop into a new bag: ' + JSON.stringify(eqDrop.bags));
    assert(eqDrop.bags[0].t >= 60 && eqDrop.bags[0].t <= 90, 'dropped bag lifetime ' + eqDrop.bags[0].t);
    const bagSlot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'bag' && s.name));
    assert(bagSlot, 'dropped weapon bag did not open');
    await tapAt(cdp, page, bagSlot.x + bagSlot.w / 2, bagSlot.y + bagSlot.h / 2);
    const reequipped = await page.evaluate(() => ({
      weapon: window.__shardwild.P.eq.weapon && window.__shardwild.P.eq.weapon.name,
      bags: window.__shardwild.bags.length
    }));
    assert(reequipped.weapon === wslot.name && reequipped.bags === 0, 'did not pick the weapon back up: ' + JSON.stringify(reequipped));

    const potSlot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Healing Draught'));
    assert(potSlot, 'backpack is missing the healing draught');
    await drag(cdp, page, potSlot.x + potSlot.w / 2, potSlot.y + potSlot.h / 2, playPt.x, playPt.y);
    const potDrop = await page.evaluate(() => {
      const sw = window.__shardwild;
      return {bags: sw.bags, inv: sw.P.inv.map(it => it && it.name), hub: sw.world.isHub};
    });
    assert(potDrop.hub, 'left the Haven while dropping');
    assert(potDrop.bags.length === 1 && potDrop.bags[0].items.length === 1 && potDrop.bags[0].items[0].name === 'Healing Draught', 'draught did not drop: ' + JSON.stringify(potDrop));
    assert(potDrop.bags[0].t >= 60 && potDrop.bags[0].t <= 90, 'draught bag lifetime');
    assert(potDrop.bags[0].col === 'brown', 'a plain draught should be a brown bag');
    assert(!potDrop.inv.includes('Healing Draught'), 'draught still in the backpack');
    await page.evaluate(() => window.__shardwild.teleport(window.__shardwild.P.x + 16, window.__shardwild.P.y));
    await frames(page, 2);
    await page.screenshot({path: path.join(ART, 'screenshot_dropped_bag.png')});
    await page.evaluate(origin => window.__shardwild.teleport(origin.x, origin.y), feet);
    await frames(page, 2);
    const potBag = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'bag' && s.name === 'Healing Draught'));
    assert(potBag, 'loot panel closed after stepping back onto the bag');
    await tapAt(cdp, page, potBag.x + potBag.w / 2, potBag.y + potBag.h / 2);
    const picked = await page.evaluate(() => ({
      bags: window.__shardwild.bags.length,
      inv: window.__shardwild.P.inv.map(it => it && it.name)
    }));
    assert(picked.bags === 0 && picked.inv.includes('Healing Draught'), 'did not pick the draught back up: ' + JSON.stringify(picked));

    const offclass = await page.evaluate(() => window.__shardwild.spawnBag([
      {k: 'weapon', w: 'bow', t: 3},
      {k: 'weapon', w: 'sword', t: 4},
      {k: 'ability', cls: 'archer', t: 2},
      {k: 'armor', a: 'heavy', t: 3}
    ]));
    assert(offclass.length === 4, 'off-class bag failed: ' + JSON.stringify(offclass));
    assert(await page.evaluate(() => window.__shardwild.bags[0].col === 'purple'), 'mid/high gear should be a purple bag');
    await page.evaluate(() => window.__shardwild.teleport(window.__shardwild.P.x + 16, window.__shardwild.P.y));
    await frames(page, 2);
    await page.screenshot({path: path.join(ART, 'screenshot_offclass_loot.png')});
    await page.evaluate(origin => window.__shardwild.teleport(origin.x, origin.y), feet);
    await frames(page, 2);
    const mergeSlot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Healing Draught'));
    assert(mergeSlot, 'no draught to merge into the bag');
    await longPress(cdp, page, mergeSlot.x + mergeSlot.w / 2, mergeSlot.y + mergeSlot.h / 2);
    const tip = await page.evaluate(() => window.__shardwild.tooltip);
    assert(tip === 'Healing Draught', 'hold did not open the tooltip: ' + tip);
    const dropBtn = await page.evaluate(() => window.__shardwild.ui.find(r => r.tag === 'drop-item'));
    assert(dropBtn, 'tooltip has no Drop button');
    await tapAt(cdp, page, dropBtn.x + dropBtn.w / 2, dropBtn.y + dropBtn.h / 2);
    const merged = await page.evaluate(() => {
      const bags = window.__shardwild.bags;
      return {n: bags.length, items: bags[0] ? bags[0].items.map(it => it.name) : [], col: bags[0] && bags[0].col};
    });
    assert(merged.n === 1 && merged.items.length === 5 && merged.items.includes('Healing Draught'), 'drop did not merge into the open bag: ' + JSON.stringify(merged));
    assert(merged.items.some(n => n.indexOf('Bow') >= 0) && merged.items.some(n => n.indexOf('Blade') >= 0), 'off-class weapons missing: ' + JSON.stringify(merged.items));

    await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.clearBags();
      sw.clearInv();
      sw.grant('hp');
      sw.grant('mp');
      sw.spawnBag(['att', 'def', 'spd', 'dex', 'vit', 'wis', 'hp', 'mp'].map(stat => ({k: 'elixir', stat})));
    });
    await frames(page, 2);
    const colors = await page.evaluate(() => {
      const c = document.getElementById('game');
      const g = c.getContext('2d', {alpha: false});
      const dpr = c.width / window.innerWidth;
      const slots = window.__shardwild.slots.filter(s => s.name && (s.area === 'inv' || s.area === 'bag'));
      return slots.map(s => {
        const x0 = Math.floor((s.x + s.w * 0.3) * dpr);
        const y0 = Math.floor((s.y + s.h * 0.32) * dpr);
        const w = Math.max(4, Math.floor(s.w * 0.4 * dpr));
        const h = Math.max(4, Math.floor(s.h * 0.4 * dpr));
        const img = g.getImageData(x0, y0, w, h).data;
        let r = 0, gv = 0, b = 0, n = 0;
        for (let i = 0; i < img.length; i += 4) {
          const R = img[i], G = img[i + 1], B = img[i + 2];
          if (R < 55 && G < 48 && B < 80) continue;
          r += R; gv += G; b += B; n++;
        }
        return {name: s.name, area: s.area, n, rgb: n ? [Math.round(r / n), Math.round(gv / n), Math.round(b / n)] : [0, 0, 0]};
      });
    });
    await page.evaluate(() => window.__shardwild.teleport(window.__shardwild.P.x + 16, window.__shardwild.P.y));
    await frames(page, 2);
    assert(colors.length >= 10, 'expected every potion on screen, got ' + JSON.stringify(colors));
    for (let i = 0; i < colors.length; i++) {
      assert(colors[i].n > 4, 'empty potion sprite ' + JSON.stringify(colors[i]));
      for (let j = i + 1; j < colors.length; j++) {
        const a = colors[i].rgb, b = colors[j].rgb;
        const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        assert(d > 22, 'potion colors too similar ' + colors[i].name + ' vs ' + colors[j].name + ' d=' + d.toFixed(1) + ' ' + JSON.stringify([a, b]));
      }
    }
    assert(await page.evaluate(() => window.__shardwild.bags[0] && window.__shardwild.bags[0].col === 'cyan'), 'elixir bag should be cyan');
    await page.screenshot({path: path.join(ART, 'screenshot_potion_colors.png')});
    await page.evaluate(origin => window.__shardwild.teleport(origin.x, origin.y), feet);
    await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.clearBags();
      sw.clearInv();
      sw.grant('hp');
    });
    await frames(page, 2);

    const chest = await page.evaluate(() => window.__shardwild.world.chest);
    await walkTo(page, cdp, chest.x, chest.y, () => {
      const P = window.__shardwild.P, c = window.__shardwild.world.chest;
      return Math.hypot(P.x - c.x, P.y - c.y) < 12;
    }, 16);
    assert(await page.evaluate(() => window.__shardwild.chestOpen), 'chest did not open');
    const cat = await page.evaluate(() => window.__shardwild.catalog);
    assert(cat.weapons === 84 && cat.abilities === 137 && cat.armors === 40 && cat.rings === 76 && cat.elixirs === 8 && cat.pots === 2 && cat.mastery === 1 && cat.key && cat.dungeonKeys === 13 && cat.test === 4 && cat.n === 362, 'catalog ' + JSON.stringify(cat));
    assert(cat.testNames && cat.testNames.join(',') === 'Godslayer Staff,Godslayer Bow,Godslayer Blade,Godslayer Katana', 'test weapons ' + JSON.stringify(cat.testNames));

    let staff = null;
    for (let i = 0; i < 8 && !staff; i++) {
      const slots = await page.evaluate(() => window.__shardwild.slots);
      staff = slots.find(s => s.area === 'chest' && s.name === 'Iron Staff');
      if (!staff) await tapTag(page, r => r.tag === 'chest-next');
    }
    assert(staff, 'Iron Staff not in the chest');
    await page.touchscreen.tap(staff.x + staff.w / 2, staff.y + staff.h / 2);
    await frames(page, 3);
    const equipped = await page.evaluate(() => {
      const w = window.__shardwild.P.eq.weapon;
      const still = window.__shardwild.slots.some(s => s.area === 'chest' && s.name === 'Iron Staff');
      return {name: w.name, tier: w.tier, still};
    });
    assert(equipped.name === 'Iron Staff' && equipped.tier === 1, 'did not equip Iron Staff: ' + JSON.stringify(equipped));
    assert(equipped.still, 'chest lost Iron Staff; it should copy');

    await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'any');
    let sawDim = false, sawUsable = false;
    for (let i = 0; i < 14; i++) {
      const slots = await page.evaluate(() => window.__shardwild.slots.filter(s => s.area === 'chest'));
      if (slots.some(s => s.dim && s.name && s.name.indexOf('Bow') >= 0)) sawDim = true;
      if (slots.some(s => !s.dim && s.name && s.name.indexOf('Staff') >= 0)) sawUsable = true;
      if (sawDim && sawUsable) break;
      await tapTag(page, r => r.tag === 'chest-next');
    }
    assert(sawDim, 'other-class bows were not dimmed');
    assert(sawUsable, 'current-class staves were not shown usable');
    await page.screenshot({path: path.join(ART, 'screenshot_test_chest.png')});

    await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'pots');
    const potNames = [];
    for (let i = 0; i < 4; i++) {
      const slots = await page.evaluate(() => window.__shardwild.slots.filter(s => s.area === 'chest' && s.name).map(s => s.name));
      potNames.push(...slots);
      const more = await page.evaluate(() => window.__shardwild.ui.some(r => r.tag === 'chest-next'));
      if (!more) break;
      await tapTag(page, r => r.tag === 'chest-next');
    }
    const potSet = new Set(potNames);
    for (const name of ['Healing Draught', 'Mana Draught', 'Elixir of Life', 'Elixir of Mind', 'Elixir of Fury', 'Elixir of Stone', 'Elixir of Wind', 'Elixir of Grace', 'Elixir of Vigor', 'Elixir of Insight', 'Potion of Mastery']) {
      assert(potSet.has(name), 'test chest potions missing ' + name + ' from ' + [...potSet].join(', '));
    }

    const caps = await page.evaluate(() => window.__shardwild.capTable);
    assert(caps.wizard.att === 75 && caps.wizard.mp === 460 && caps.wizard.def === 15 && caps.wizard.hp === 650, 'wizard caps ' + JSON.stringify(caps.wizard));
    assert(caps.archer.dex === 75 && caps.archer.spd === 75 && caps.archer.hp === 740, 'archer caps ' + JSON.stringify(caps.archer));
    assert(caps.knight.hp === 960 && caps.knight.def === 42 && caps.knight.mp === 250 && caps.knight.spd === 40, 'knight caps ' + JSON.stringify(caps.knight));
    assert(caps.wizard.att > caps.archer.att && caps.archer.att > caps.knight.att, 'attack caps should fall off from the caster');
    assert(caps.wizard.hp < caps.archer.hp && caps.archer.hp < caps.knight.hp, 'HP caps should rise toward the tank');
    assert(caps.wizard.def < caps.archer.def && caps.archer.def < caps.knight.def, 'defense caps should rise toward the tank');
    assert(caps.archer.dex > caps.wizard.dex && caps.archer.dex > caps.knight.dex, 'archer should cap dexterity highest');
    assert(caps.archer.spd > caps.wizard.spd && caps.wizard.spd > caps.knight.spd, 'speed caps ' + JSON.stringify(caps));
    assert(caps.wizard.mp > caps.archer.mp && caps.archer.mp > caps.knight.mp, 'MP caps should fall off from the caster');

    await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.clearInv();
      sw.setStat('att', sw.caps.att);
      sw.grant({k: 'elixir', stat: 'att'});
    });
    await frames(page, 2);
    let fury = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Elixir of Fury'));
    assert(fury, 'Elixir of Fury was not in the backpack');
    const capped = await page.evaluate(() => window.__shardwild.statText.find(s => s.k === 'att'));
    await tapAt(cdp, page, fury.x + fury.w / 2, fury.y + fury.h / 2);
    const blocked = await page.evaluate(() => {
      const sw = window.__shardwild;
      return {
        att: sw.statText.find(s => s.k === 'att'),
        left: sw.P.inv.filter(it => it && it.name === 'Elixir of Fury').length,
        toasts: sw.toasts
      };
    });
    assert(blocked.att.base === capped.base && blocked.att.maxed, 'capped attack still changed ' + JSON.stringify(blocked));
    assert(blocked.left === 1, 'maxed elixir was consumed');
    assert(blocked.toasts.some(t => /maxed/i.test(t)), 'no maxed message ' + JSON.stringify(blocked.toasts));

    await page.evaluate(cap => window.__shardwild.setStat('att', cap - 4), blocked.att.cap);
    fury = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Elixir of Fury'));
    assert(fury, 'elixir disappeared before the under-cap drink');
    await tapAt(cdp, page, fury.x + fury.w / 2, fury.y + fury.h / 2);
    const drank = await page.evaluate(() => {
      const sw = window.__shardwild;
      return {att: sw.statText.find(s => s.k === 'att').base, left: sw.P.inv.filter(it => it && it.name === 'Elixir of Fury').length};
    });
    assert(drank.att === blocked.att.cap - 3 && drank.left === 0, 'inventory elixir did not drink ' + JSON.stringify(drank));

    await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.clearInv();
      for (const k of Object.keys(sw.caps)) sw.setStat(k, sw.caps[k] - (k === 'hp' || k === 'mp' ? 30 : 4));
      sw.grant({k: 'mastery'});
    });
    await frames(page, 2);
    const mastery = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Potion of Mastery'));
    assert(mastery, 'Potion of Mastery was not in the backpack');
    await tapAt(cdp, page, mastery.x + mastery.w / 2, mastery.y + mastery.h / 2);
    const maxed = await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.save();
      const saved = JSON.parse(localStorage.getItem('shardwild_chars_v1') || '{}');
      const slot = saved.slots && saved.slots.find(s => s && s.cls === 'wizard');
      return {
        lines: sw.statText,
        left: sw.P.inv.filter(it => it && it.name === 'Potion of Mastery').length,
        saved: slot && slot.stats
      };
    });
    assert(maxed.left === 0, 'mastery potion was not consumed');
    assert(maxed.lines.every(s => s.maxed && s.base === s.cap), 'mastery did not max every stat ' + JSON.stringify(maxed.lines));
    assert(maxed.saved && maxed.saved.att === caps.wizard.att && maxed.saved.hp === caps.wizard.hp, 'maxed stats were not saved ' + JSON.stringify(maxed.saved));
    await frames(page, 2);
    const gold = await page.evaluate(() => {
      const c = document.getElementById('game');
      const g = c.getContext('2d', {alpha: false});
      const dpr = c.width / window.innerWidth;
      const rows = window.__shardwild.ui.filter(r => r.tag === 'stat' && r.maxed);
      let n = 0;
      for (const r of rows) {
        const x0 = Math.max(0, Math.floor(r.x * dpr));
        const y0 = Math.max(0, Math.floor(r.y * dpr));
        const w = Math.max(1, Math.floor(r.w * dpr));
        const h = Math.max(1, Math.floor(r.h * dpr));
        const img = g.getImageData(x0, y0, w, h).data;
        for (let i = 0; i < img.length; i += 4) {
          if (img[i] > 200 && img[i + 1] > 150 && img[i + 2] < 140) n++;
        }
      }
      return {rows: rows.length, gold: n};
    });
    assert(gold.rows >= 8 && gold.gold > 12, 'maxed stats are not drawn in gold ' + JSON.stringify(gold));
    await page.screenshot({path: path.join(ART, 'screenshot_stats_maxed.png')});

    await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.grant({k: 'mastery'});
    });
    await frames(page, 2);
    const again = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'inv' && s.name === 'Potion of Mastery'));
    assert(again, 'second mastery missing');
    await tapAt(cdp, page, again.x + again.w / 2, again.y + again.h / 2);
    const kept = await page.evaluate(() => ({
      left: window.__shardwild.P.inv.filter(it => it && it.kind === 'mastery').length,
      toasts: window.__shardwild.toasts
    }));
    assert(kept.left === 1, 'mastery was consumed when already maxed');
    assert(kept.toasts.some(t => /maxed/i.test(t)), 'already maxed had no message ' + JSON.stringify(kept.toasts));
    await page.evaluate(() => {
      const sw = window.__shardwild;
      const base = {hp: 120, mp: 120, att: 14, def: 0, spd: 11, dex: 12, vit: 8, wis: 13};
      for (const k of Object.keys(base)) sw.setStat(k, base[k]);
      sw.P.hp = Math.min(sw.P.hp, base.hp);
      sw.P.mp = Math.min(sw.P.mp, base.mp);
      sw.clearInv();
      sw.grant('hp');
    });

    const classes = [
      ['wizard', 'Splintered Staff', 'Starforged Staff', 'Mythic Staff', 'Hollow Crown Staff', 'Hollow Spellbook', 'Hollow Robe'],
      ['archer', 'Splintered Bow', 'Starforged Bow', 'Mythic Bow', 'Kingsbane Bow', 'Hollow Quiver', 'Hollow Jerkin'],
      ['knight', 'Splintered Blade', 'Starforged Blade', 'Mythic Blade', "Morvane's Edge", 'Hollow Shield', 'Hollow Plate']
    ];
    for (const [tab, t0, t4, t7, utW, utA, utR] of classes) {
      await openChestTab(page, tab);
      const low = await findChest(page, [t0, t4, t7]);
      assert(low.indexOf(t0) >= 0 && low.indexOf(t4) >= 0 && low.indexOf(t7) >= 0, tab + ' tier row ' + low.join(','));
      await frames(page, 3);
      await page.screenshot({path: path.join(ART, 'screenshot_chest_' + tab + '_t0_t7.png')});
      await findChest(page, [utW]);
      await frames(page, 3);
      await page.screenshot({path: path.join(ART, 'screenshot_chest_' + tab + '_ut_weapon.png')});
      await findChest(page, [utA]);
      await frames(page, 3);
      await page.screenshot({path: path.join(ART, 'screenshot_chest_' + tab + '_ut_ability.png')});
      await findChest(page, [utR]);
      await frames(page, 3);
      await page.screenshot({path: path.join(ART, 'screenshot_chest_' + tab + '_ut_armor.png')});
    }
    await tapTag(page, r => r.tag === 'chest-tab' && r.tab === 'rings');
    await findChest(page, ['Ring of Mythic Health']);
    await frames(page, 3);
    await page.screenshot({path: path.join(ART, 'screenshot_chest_rings_ut.png')});

    const utSlot = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Hollow Crown Staff'));
    if (!utSlot) {
      await openChestTab(page, 'wizard');
      await findChest(page, ['Hollow Crown Staff']);
    }
    const crown = await page.evaluate(() => window.__shardwild.slots.find(s => s.area === 'chest' && s.name === 'Hollow Crown Staff'));
    assert(crown, 'Hollow Crown Staff slot missing');
    await page.touchscreen.tap(crown.x + crown.w / 2, crown.y + crown.h / 2);
    await frames(page, 4);
    const crowned = await page.evaluate(() => {
      const w = window.__shardwild.P.eq.weapon;
      return {name: w.name, shot: w.shot, col: w.col};
    });
    assert(crowned.name === 'Hollow Crown Staff' && crowned.shot === 'ring', 'UT staff equip ' + JSON.stringify(crowned));
    await fireBurst(page, cdp);
    const utShots = await page.evaluate(() => window.__shardwild.projectiles.filter(s => s.shape === 'ring'));
    assert(utShots.length > 0 && utShots.every(s => s.col === crowned.col), 'UT projectile ' + JSON.stringify(utShots.slice(0, 4)) + ' want ' + crowned.col);
    await page.screenshot({path: path.join(ART, 'screenshot_ut_projectiles.png')});

    await page.waitForTimeout(500);
    const fpsChest = await page.evaluate(() => window.__shardwild.fps);
    assert(fpsChest > 50, 'fps while chest shimmer is up: ' + fpsChest);

    await walkTo(page, cdp, chest.x + 48, chest.y, () => !window.__shardwild.chestOpen, 14);
    const bagNames = await page.evaluate(() => window.__shardwild.spawnBag([{k:'weapon', w:'staff', t:8}, {k:'ring', t:8, stat:'hp'}]));
    assert(bagNames.indexOf('Hollow Crown Staff') >= 0 && bagNames.indexOf('Ring of Mythic Health') >= 0, 'bag ' + bagNames.join(','));
    await frames(page, 4);
    const bagSlots = await page.evaluate(() => window.__shardwild.slots.filter(s => s.area === 'bag').map(s => s.name + ':' + s.tier));
    assert(bagSlots.some(s => s.indexOf('Hollow Crown Staff:8') === 0), 'loot panel ' + bagSlots.join(','));
    await page.screenshot({path: path.join(ART, 'screenshot_loot_bag_ut.png')});

    const hubBeacons = await page.evaluate(() => (window.__shardwild.world.beacons || []).map(b => b.id));
    assert(!hubBeacons.length, 'the Haven should not contain a beacon ' + hubBeacons.join(','));
    await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.teleport(sw.world.spawn.x, sw.world.spawn.y);
    });
    await frames(page, 4);
    await page.screenshot({path: path.join(ART, 'screenshot_v16_haven.png')});

    await tapTag(page, r => r.tag === 'minimap');
    assert(await page.evaluate(() => window.__shardwild.mapOpen), 'minimap tap did not open the map');
    const held = await page.evaluate(() => ({x: window.__shardwild.P.x, y: window.__shardwild.P.y, hp: window.__shardwild.P.hp, m: window.__shardwild.layout.move}));
    await nudge(cdp, page, held.m.x, held.m.y, 50, -20);
    const held2 = await page.evaluate(() => ({x: window.__shardwild.P.x, y: window.__shardwild.P.y, hp: window.__shardwild.P.hp, map: window.__shardwild.mapOpen}));
    assert(held2.map, 'stick input closed the map');
    assert(Math.hypot(held2.x - held.x, held2.y - held.y) < 1, 'player moved while the map was open');
    assert(held2.hp >= held.hp - 0.01, 'player took damage while the map was open');
    await tapTag(page, r => r.tag === 'map-close');
    assert(!(await page.evaluate(() => window.__shardwild.mapOpen)), 'close button did not close the map');
    await tapTag(page, r => r.tag === 'minimap');
    assert(await page.evaluate(() => window.__shardwild.mapOpen), 'minimap did not reopen');
    await page.touchscreen.tap(3, 3);
    await frames(page, 2);
    assert(!(await page.evaluate(() => window.__shardwild.mapOpen)), 'outside tap did not close the map');

    const portal = await page.evaluate(() => window.__shardwild.world.portal);
    await walkOntoPortal(page, cdp, portal.x, portal.y);
    assert(await page.evaluate(() => window.__shardwild.place) === 'haven', 'walking onto the Shardwild portal entered the realm');
    const enterHud = await page.evaluate(() => {
      const sw = window.__shardwild;
      const btn = sw.ui.find(r => r.tag === 'portal-enter');
      const L = sw.layout;
      const stick = L.stickR;
      return {
        btn,
        aim: {x: L.aim.x - stick, y: L.aim.y - stick, w: stick * 2, h: stick * 2},
        move: {x: L.move.x - stick, y: L.move.y - stick, w: stick * 2, h: stick * 2},
        haven: sw.ui.find(r => r.tag === 'haven'),
        mm: sw.ui.find(r => r.tag === 'minimap'),
        panel: L.panel,
        slots: sw.slots.map(s => ({x: s.x, y: s.y, w: s.w, h: s.h}))
      };
    });
    assert(enterHud.btn && enterHud.btn.label === 'Enter Shardwild', 'Shardwild enter label ' + JSON.stringify(enterHud.btn));
    assert(enterHud.btn.w >= 160 && enterHud.btn.h >= 48, 'enter button is too small ' + JSON.stringify(enterHud.btn));
    assert(enterHud.btn.x + enterHud.btn.w <= enterHud.panel.x + 1, 'enter button overlaps the inventory');
    assert(!rectsOverlap(enterHud.btn, enterHud.aim), 'enter button overlaps the aim stick');
    assert(!rectsOverlap(enterHud.btn, enterHud.move), 'enter button overlaps the move stick');
    assert(!rectsOverlap(enterHud.btn, enterHud.haven), 'enter button overlaps Haven');
    assert(!rectsOverlap(enterHud.btn, enterHud.mm), 'enter button overlaps the minimap');
    for (const s of enterHud.slots) assert(!rectsOverlap(enterHud.btn, s), 'enter button overlaps a slot');
    await page.screenshot({path: path.join(ART, 'screenshot_portal_enter.png')});
    await tapEnterPortal(page);
    await page.waitForFunction(() => window.__shardwild.place === 'realm', {timeout: 8000});
    assert(await page.evaluate(() => window.__shardwild.place) === 'realm', 'Enter Shardwild did not enter');
    await frames(page, 2);
    const nearest = await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.P.invuln = 4;
      sw.setPortals([
        {name: 'Far Burrow', x: sw.P.x + 22, y: sw.P.y},
        {name: 'Near Burrow', x: sw.P.x + 4, y: sw.P.y}
      ]);
      return true;
    });
    assert(nearest, 'could not place overlapping portals');
    await frames(page, 3);
    const portalPick = await page.evaluate(() => {
      const btn = window.__shardwild.ui.find(r => r.tag === 'portal-enter');
      return btn ? btn.label : '';
    });
    assert(portalPick === 'Enter Near Burrow', 'nearest portal was not chosen: ' + portalPick);
    const shore = await page.evaluate(() => {
      const sw = window.__shardwild;
      const home = {x: sw.P.x, y: sw.P.y};
      sw.teleport(sw.P.x, sw.P.y + 90);
      sw.setPortals([]);
      return home;
    });
    await frames(page, 3);
    assert(!(await page.evaluate(() => window.__shardwild.ui.some(r => r.tag === 'portal-enter'))), 'Enter stayed up after walking away');
    await page.evaluate(home => window.__shardwild.teleport(home.x, home.y), shore);
    await frames(page, 2);
    const realm = await page.evaluate(() => {
      const w = window.__shardwild.world;
      const P = window.__shardwild.P;
      const half = w.w * 8 / 2;
      const tx = Math.floor(P.x / 8), ty = Math.floor(P.y / 8);
      return {
        w: w.w, h: w.h,
        zone: w.zone[ty * w.w + tx],
        boss: w.boss ? {x: w.boss.x, y: w.boss.y} : null,
        n: (w.beacons || []).length,
        ids: (w.beacons || []).map(b => b.id),
        bands: (w.beacons || []).map(b => Math.hypot(b.x - w.cx, b.y - w.cy) / half),
        chunked: !!w.chunked,
        canvas: !!w.canvas,
        mini: !!(w.mini && w.mini.width === w.w && w.mini.height === w.h)
      };
    });
    assert(realm.w === 1200 && realm.h === 1200, 'realm should be 1200x1200, got ' + realm.w + 'x' + realm.h);
    assert(realm.w === realm.h, 'realm should stay square');
    assert(realm.w * realm.h >= 400 * 400 * 3.5, 'playable area is not about four times the 400-tile realm ' + (realm.w * realm.h));
    assert(realm.chunked === true && !realm.canvas && realm.mini, 'realm should draw chunks and keep a prerendered minimap');
    assert(realm.zone === 6, 'coast entry landed inland, zone ' + realm.zone);
    assert(!realm.boss, 'Hollow Guard should wait for a full clear ' + JSON.stringify(realm.boss));
    const held12 = await page.evaluate(() => {
      const before = window.__shardwild.setClear(12);
      return {before, boss: !!(window.__shardwild.world.boss)};
    });
    assert(held12.before.kills === 12 && held12.before.pct === '75' && !held12.boss, 'a full v30 bar should sit at 12/16 with no boss ' + JSON.stringify(held12));
    const rose = await page.evaluate(() => {
      window.__shardwild.setClear(16);
      const b = window.__shardwild.world.boss;
      return b ? {x: b.x, y: b.y, name: b.name} : null;
    });
    assert(rose && rose.name === 'Morvane, the Hollow Guard' && Math.hypot(rose.x - realm.w * 8 / 2, rose.y - realm.h * 8 / 2) < 8, 'boss is not at the center ' + JSON.stringify(rose));
    assert(realm.n === 8, 'expected 8 realm beacons, got ' + JSON.stringify(realm));
    assert(realm.bands[0] > 0.72 && realm.bands[0] < 0.93, 'shore beacon band ' + realm.bands[0]);
    assert(realm.bands[3] > 0.12 && realm.bands[3] < 0.32, 'star beacon band ' + realm.bands[3]);
    await tapTag(page, r => r.tag === 'minimap');
    assert(await page.evaluate(() => window.__shardwild.mapOpen), 'realm map did not open');
    const locked = await page.evaluate(() => window.__shardwild.ui.filter(r => r.tag === 'beacon' && r.where === 'map'));
    assert(locked.length === 8, 'map beacon icons ' + locked.length);
    assert(locked.every(b => !b.unlocked), 'realm beacons should start locked: ' + JSON.stringify(locked.map(b => b.beacon)));
    await page.evaluate(() => {
      const sw = window.__shardwild;
      const w = sw.world;
      for (let y = 0; y < w.h; y += 16) for (let x = 0; x < w.w; x += 16) sw.P.explored['r:' + ((x / 16) | 0) + ',' + ((y / 16) | 0)] = 1;
    });
    await frames(page, 3);
    await page.screenshot({path: path.join(ART, 'screenshot_expanded_map.png')});
    await tapTag(page, r => r.tag === 'map-close');
    assert(!(await page.evaluate(() => window.__shardwild.mapOpen)), 'realm map did not close');

    const shoreBeacon = await page.evaluate(() => {
      const sw = window.__shardwild;
      const b = sw.world.beacons.find(x => x.id === 'shore');
      sw.teleport(b.x + 28, b.y);
      sw.P.invuln = 8;
      return {x: b.x, y: b.y};
    });
    await walkTo(page, cdp, shoreBeacon.x, shoreBeacon.y, () => window.__shardwild.beacons.indexOf('shore') >= 0, 14);
    await page.evaluate(() => {
      const sw = window.__shardwild;
      const b = sw.world.beacons.find(x => x.id === 'shore');
      sw.teleport(b.x + 70, b.y + 36);
      sw.P.invuln = 4;
    });
    await frames(page, 2);
    const beforeWarp = await page.evaluate(() => ({x: window.__shardwild.P.x, y: window.__shardwild.P.y}));
    await tapTag(page, r => r.tag === 'minimap');
    await tapTag(page, r => r.tag === 'beacon' && r.beacon === 'shore' && r.where === 'map' && r.unlocked);
    const warped = await page.evaluate(() => {
      const P = window.__shardwild.P, b = window.__shardwild.world.beacons.find(x => x.id === 'shore');
      return {x: P.x, y: P.y, d: Math.hypot(P.x - b.x, P.y - b.y), inv: P.invuln, flash: window.__shardwild.flash, map: window.__shardwild.mapOpen};
    });
    assert(warped.d < 2, 'teleport missed the shore beacon: ' + JSON.stringify(warped));
    assert(Math.hypot(warped.x - beforeWarp.x, warped.y - beforeWarp.y) > 30, 'teleport did not move the player');
    assert(warped.inv > 2, 'no arrival invulnerability: ' + JSON.stringify(warped));
    assert(warped.flash > 0, 'no warp flash');
    assert(!warped.map, 'map stayed open after warp');
    await frames(page, 2);
    await page.screenshot({path: path.join(ART, 'screenshot_beacon.png')});

    await page.waitForTimeout(600);
    const fpsRealm = await page.evaluate(() => window.__shardwild.fps);
    assert(fpsRealm > 50, 'fps in the larger realm: ' + fpsRealm);

    const gods = await page.evaluate(() => {
      const sw = window.__shardwild;
      const info = sw.godInfo();
      sw.enterRealm();
      const w = sw.world;
      let x = w.cx + 150, y = w.cy - 20;
      for (let i = 0; i < 12 && sw.zoneAt(x, y) !== 3; i++) { x -= 8; y += 4; }
      sw.teleport(x, y);
      sw.P.invuln = 30;
      sw.clearFoes();
      const spawned = info.types.map((type, i) => sw.spawnAt(type, x + ((i % 3) - 1) * 36, y + (Math.floor(i / 3) - 0.5) * 34, 3));
      const foes = sw.foes.filter(f => !f.boss);
      return {info, zone: sw.zoneAt(sw.P.x, sw.P.y), spawned, foes, names: (w.beacons || []).map(b => b.name)};
    });
    assert(gods.info.name === 'Godlands' && gods.names.indexOf('Godlands') >= 0, 'Godlands name missing ' + JSON.stringify({info: gods.info.name, names: gods.names}));
    assert(gods.names.indexOf('Starfall Heights') < 0, 'Starfall beacon name remains');
    assert(gods.info.cap >= 7 && gods.info.cap <= 10 && gods.info.elite === 0, 'Godlands density ' + JSON.stringify(gods.info));
    assert(gods.info.types.length >= 8 && gods.info.kinds.every(k => k.god && k.scale > 1 && k.scale < 1.4 && k.r >= 3 && k.r <= 4 && k.hp >= 3000 && k.hp <= 5600), 'Godlands kinds ' + JSON.stringify(gods.info.kinds));
    assert(!gods.info.types.some(t => ['crab', 'imp', 'wolf', 'hexer', 'ogre', 'wisp'].indexOf(t) >= 0), 'trash still lives in the Godlands');
    assert(gods.zone === 3, 'player did not stand in the Godlands ' + gods.zone);
    assert(gods.foes.filter(f => !f.event).length >= 3 && gods.foes.filter(f => !f.event).every(f => f.god && f.scale > 1 && f.scale < 1.4 && f.r >= 3 && f.r <= 4), 'spawned foes are not gods ' + JSON.stringify(gods.foes));
    await frames(page, 3);
    await page.screenshot({path: path.join(ART, 'screenshot_godlands.png')});
    const spawnedMore = await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.P.invuln = 30;
      for (let n = 0; n < 8; n++) sw.pump(10);
      return sw.foes.filter(f => !f.boss).map(f => ({type: f.type, god: f.god, scale: f.scale, r: f.r}));
    });
    assert(spawnedMore.filter(f => !f.event).length >= 3 && spawnedMore.filter(f => !f.event).every(f => f.god && f.scale > 1 && f.scale < 1.4 && f.r >= 3 && f.r <= 4), 'spawner added something that is not a god ' + JSON.stringify(spawnedMore));

    const leash = await page.evaluate(() => {
      const sw = window.__shardwild;
      sw.enterRealm();
      sw.clearFoes();
      const spot = sw.findLeashPull();
      if (!spot) return {error: 'no border'};
      const foe = sw.spawnAt('wolf', spot.hx, spot.hy, spot.homeZone);
      sw.moveFoe(foe.i, spot.x, spot.y);
      const boss = sw.foes.find(f => f.boss);
      const bossHome = boss ? {x: boss.homeX, y: boss.homeY} : null;
      let bossPull = null;
      if (boss) {
        const w = sw.world;
        for (let dist = 24; dist < w.w * 4 && !bossPull; dist += 8) {
          const x = w.cx + dist, y = w.cy;
          if (sw.zoneAt(x, y) === 3 || sw.blocked(x, y)) continue;
          // Far enough past the border that the soft margin no longer lets the boss chase.
          if (Math.hypot(x - boss.homeX, y - boss.homeY) > 48) bossPull = {x, y};
        }
        if (!bossPull) bossPull = {x: spot.x + 20, y: spot.y};
        sw.moveFoe(boss.i, bossPull.x, bossPull.y);
      }
      sw.teleport(spot.px, spot.py);
      sw.P.invuln = 30;
      const before = sw.foes.find(f => f.i === foe.i);
      const beforeBoss = boss ? sw.foes.find(f => f.boss) : null;
      const d0 = Math.hypot(before.x - before.homeX, before.y - before.homeY);
      const bd0 = beforeBoss ? Math.hypot(beforeBoss.x - beforeBoss.homeX, beforeBoss.y - beforeBoss.homeY) : 0;
      sw.pump(18);
      const after = sw.foes.find(f => f.type === 'wolf' && !f.boss);
      const afterBoss = sw.foes.find(f => f.boss);
      const d1 = after ? Math.hypot(after.x - after.homeX, after.y - after.homeY) : 1e9;
      const bd1 = afterBoss ? Math.hypot(afterBoss.x - afterBoss.homeX, afterBoss.y - afterBoss.homeY) : 1e9;
      if (boss) sw.moveFoe(boss.i, bossHome.x, bossHome.y);
      return {spot, d0, d1, bd0, bd1, homeZone: before.zone, outZone: spot.outZone, playerZone: sw.zoneAt(sw.P.x, sw.P.y)};
    });
    assert(!leash.error, 'leash setup failed ' + JSON.stringify(leash));
    assert(leash.outZone !== leash.homeZone, 'pull did not cross a region border ' + JSON.stringify(leash));
    assert(leash.d1 < leash.d0 - 8, 'leashed enemy did not walk home ' + JSON.stringify(leash));
    assert(leash.bd1 < leash.bd0 - 8, 'boss did not walk back toward the Godlands ' + JSON.stringify(leash));
    assert(leash.playerZone !== leash.homeZone, 'player should still be across the border');

    await terrainRegionsAndHeroes(page);

    await homeButtonAndAim(page, cdp);

    await charactersVaultWeapons(page, cdp);

    await tideclawAndStatus(page, cdp);

    await v12Coverage(page, cdp);

    await v14Shots(page);
    await v15Shots(page);
    await v16Shots(page);

    await page.waitForTimeout(1200);
    const fps = await page.evaluate(() => window.__shardwild.fps);
    assert(fps > 50, 'fps too low: ' + fps);
    assert(!errors.length, 'console errors:\n' + errors.join('\n'));
    console.log('ok fps=' + fps.toFixed(1) + ' realm=' + realm.w + 'x' + realm.h + ' catalog=' + cat.n + ' beacons=' + realm.ids.join(','));
  } catch (err) {
    const fail = path.join(ART, 'screenshot_failure.png');
    try { await page.screenshot({path: fail}); } catch (e) {}
    if (errors.length) console.error(errors.join('\n'));
    throw err;
  } finally {
    try { await browser.close(); } catch (e) {}
    try { server.close(); } catch (e) {}
  }
}

main().catch(err => { console.error(err); process.exit(1); });
