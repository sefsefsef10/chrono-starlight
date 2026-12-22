#!/usr/bin/env node
/**
 * Headless playtest of the built game: `pnpm build && pnpm verify`.
 * Drives the game with real key presses and clicks. The `?qa=1` hook is used to read state
 * and to travel between far-apart places, never to fake an outcome.
 * Screenshots land in .verify-artifacts/ (gitignored).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, '.verify-artifacts');
const BROWSERS = process.env.PLAYWRIGHT_BROWSERS_PATH || '/root/t3-durable/playwright-browsers';

function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const dirs = existsSync(BROWSERS) ? readdirSync(BROWSERS).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const d of dirs) {
    const p = join(BROWSERS, d, 'chrome-linux64', 'chrome');
    if (existsSync(p)) return p;
  }
  throw new Error(`No Chromium under ${BROWSERS}. Set CHROMIUM_PATH.`);
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

const problems = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) problems.push(`${name} ${detail}`);
}

const id = (t) => `[data-testid="${t}"]`;

function watch(page, label) {
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`[${label}] console.error: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[${label}] pageerror: ${e.stack || e.message}`));
}

const shot = async (page, name) => {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log(`     shot ${name}.png`);
};
const world = (page, fn, arg) =>
  page.evaluate(([src, a]) => new Function('w', 'a', `return (${src})(w,a)`)(window.__CHRONO__.world, a), [fn.toString(), arg]);

/** Finish any open conversation by pressing the advance key like a player would. */
async function clearDialogue(page, limit = 60) {
  for (let i = 0; i < limit; i += 1) {
    if (!(await world(page, (w) => !!w?.dialogue))) return true;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(90);
  }
  return !(await world(page, (w) => !!w?.dialogue));
}

/** Wait for a live prompt and press on the beat. */
async function pressOnBeat(page, kinds, timeout = 20000) {
  const kind = await page
    .waitForFunction(
      (ks) => {
        const p = window.__CHRONO__.combat?.prompt();
        if (!p || !ks.includes(p.kind)) return null;
        if (p.kind === 'charge') return p.kind;
        return p.msToBeat < 45 && p.msToBeat > -60 ? p.kind : null;
      },
      kinds,
      { timeout, polling: 'raf' },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);
  if (!kind) return null;
  await page.keyboard.press('Space');
  return kind;
}

const combat = (page) =>
  page.evaluate(() => {
    const c = window.__CHRONO__.combat;
    if (!c) return null;
    const s = c.state;
    return {
      phase: s.phase, stats: s.stats, echo: s.starEcho, rewind: s.rewindCharges, canRewind: s.canRewind, activeUid: s.activeUid,
      hp: s.combatants.map((x) => [x.uid, x.hp]), fieldEra: s.fieldEra, action: s.action?.kind ?? null, turns: s.stats.turns,
    };
  });

/** Wait until the command wheel opens, parrying whatever comes meanwhile. */
async function untilCommand(page, timeout = 60000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const c = await combat(page);
    if (!c || ['victory', 'defeat', 'fled'].includes(c.phase)) return c?.phase ?? null;
    if (c.phase === 'command' && c.activeUid) return 'command';
    await pressOnBeat(page, ['parry'], 400);
  }
  return null;
}

async function attack(page) {
  await page.click(id('cmd-attack'));
  await page.waitForTimeout(120);
  if (await page.locator(id('target-confirm')).isVisible().catch(() => false)) await page.click(id('target-confirm'));
  return pressOnBeat(page, ['hit', 'bounce', 'triple', 'charge'], 5000);
}

// The command wheel must not hide a boss or the hero who is choosing.
async function wheelAudit(page, label) {
  const bad = [];
  const seen = new Set();
  await page.evaluate(() => {
    const s = window.__CHRONO__.combat.state;
    for (const h of s.combatants) {
      if (h.side !== 'hero' || h.ko) continue;
      h.atb = 100;
      if (!s.ready.includes(h.uid)) s.ready.push(h.uid);
    }
  });
  for (let i = 0; i < 3; i += 1) {
    await page.click(id('cycle'));
    await page.waitForTimeout(250);
    const hit = await page.evaluate(() => {
      const c = window.__CHRONO__;
      const s = c.combat.state;
      const k = innerHeight < 530 ? 0.75 : 1;
      const boxes = [...document.querySelectorAll('.wheel .cmd')].map((e) => e.getBoundingClientRect());
      const who = s.combatants.filter((x) => x.uid === s.activeUid || (x.foeId && c.content.foes[x.foeId].boss));
      const hidden = who.filter((x) => {
        const p = c.game.renderer.project(x.pos);
        const [w, h] = x.foeId ? [90 * k, 190 * k] : [22 * k, 64 * k];
        return boxes.some((r) => r.right > p.x - w && r.left < p.x + w && r.bottom > p.y - h && r.top < p.y);
      });
      const active = s.combatants.find((x) => x.uid === s.activeUid)?.name;
      return { active, wheels: boxes.length, hidden: hidden.map((x) => x.name) };
    });
    seen.add(hit.active);
    if (hit.wheels !== 4 || hit.hidden.length) bad.push(JSON.stringify(hit));
    await shot(page, `35-wheel-${label}-${hit.active?.toLowerCase()}`);
  }
  check(`${label}: wheel hides neither boss nor active hero (all three heroes)`, seen.size === 3 && !bad.length, bad.join(' '));
}

async function layoutAudit(page, label) {
  const bad = await page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways');
    for (const el of document.querySelectorAll('button')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || cs.visibility === 'hidden' || !el.checkVisibility?.({ opacityProperty: true })) continue;
      let clip = el.parentElement;
      let scrolls = false;
      while (clip) {
        if (/(auto|scroll)/.test(getComputedStyle(clip).overflowY)) scrolls = true;
        clip = clip.parentElement;
      }
      if (!scrolls && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1))
        out.push(`offscreen: ${el.dataset.testid || el.textContent.trim().slice(0, 24)}`);
    }
    return out;
  });
  check(`${label}: layout stays on screen`, bad.length === 0, bad.join('; '));
}

async function desktop(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  watch(page, 'desktop');
  await page.goto(url);
  await page.waitForSelector(id('title-new'));
  await page.waitForTimeout(900);
  await shot(page, '01-title');
  await layoutAudit(page, 'title');

  // New Journey
  await page.click(id('title-new'));
  await page.waitForFunction(() => !!window.__CHRONO__?.world);
  await page.waitForTimeout(700);
  if (await world(page, (w) => !!w.dialogue)) {
    await page.waitForTimeout(1400);
    await shot(page, '02-intro-dialogue');
  }
  check('intro conversation can be finished', await clearDialogue(page));
  await page.waitForTimeout(400);
  await shot(page, '03-village-1000');
  await layoutAudit(page, 'explore');

  // Walk and jump
  const p0 = await world(page, (w) => ({ ...w.body.pos }));
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(450);
  await page.keyboard.up('ArrowRight');
  const p1 = await world(page, (w) => ({ ...w.body.pos }));
  check('player walks', Math.hypot(p1.x - p0.x, p1.y - p0.y) > 0.5, JSON.stringify([p0, p1]));

  // Jump onto a real 1-level ledge found on the live map
  const ledge = await world(page, (w) => {
    const m = w.map;
    const ents = w.visibleEntities();
    const free = (x, y) => !ents.some((e) => e.type !== 'trigger' && Math.hypot(e.x - x - 0.5, e.y - y - 0.5) < 0.95);
    const dirs = [[1, 0, ['ArrowRight', 'ArrowDown']], [0, 1, ['ArrowLeft', 'ArrowDown']], [-1, 0, ['ArrowLeft', 'ArrowUp']], [0, -1, ['ArrowRight', 'ArrowUp']]];
    const at = (x, y) => m.tiles[y * m.width + x];
    const stand = (t) => t && !t.solid && t.kind !== 'water' && t.kind !== 'void';
    for (let y = 2; y < m.height - 2; y += 1)
      for (let x = 2; x < m.width - 2; x += 1)
        for (const [dx, dy, keys] of dirs) {
          const a = at(x, y);
          const b = at(x + dx, y + dy);
          const c = at(x + 2 * dx, y + 2 * dy);
          if (stand(a) && stand(b) && stand(c) && b.z - a.z === 1 && c.z >= b.z && free(x, y) && free(x + dx, y + dy))
            return { x: x + 0.5, y: y + 0.5, z: a.z, top: b.z, keys };
        }
    return null;
  });
  check('map has a jumpable ledge', !!ledge);
  if (ledge) {
    await page.evaluate((l) => window.__CHRONO__.teleport(window.__CHRONO__.world.state.zone, window.__CHRONO__.world.state.era, l.x, l.y), ledge);
    await page.waitForTimeout(250);
    for (const k of ledge.keys) await page.keyboard.down(k);
    await page.waitForTimeout(90);
    await page.keyboard.press('Space', { delay: 160 });
    await page.waitForTimeout(260);
    await shot(page, '04-jump-ledge');
    await page.waitForTimeout(260);
    for (const k of ledge.keys) await page.keyboard.up(k);
    await page.waitForTimeout(350);
    const z = await world(page, (w) => w.body.pos.z);
    check('jump lands on the ledge', z >= ledge.top - 0.01, `z=${z}, ledge=${ledge.top}`);
    await clearDialogue(page);
  }

  // Talk to an NPC with the interact key
  const npc = await world(page, (w) => {
    const n = w.visibleEntities().find((e) => e.type === 'npc');
    const m = w.map;
    for (const [dx, dy] of [[0.9, 0], [0, 0.9], [-0.9, 0], [0, -0.9], [0.8, 0.8]]) {
      const t = m.tiles[Math.floor(n.y + dy) * m.width + Math.floor(n.x + dx)];
      const g = m.tiles[Math.floor(n.y) * m.width + Math.floor(n.x)];
      if (t && !t.solid && t.z === g.z && t.kind !== 'water' && t.kind !== 'void') return { x: n.x + dx, y: n.y + dy, name: n.name };
    }
    return { x: n.x, y: n.y + 1, name: n.name };
  });
  await page.evaluate((n) => window.__CHRONO__.teleport(window.__CHRONO__.world.state.zone, window.__CHRONO__.world.state.era, n.x, n.y), npc);
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  check(`talking to ${npc.name} opens dialogue`, await world(page, (w) => !!w.dialogue));
  await shot(page, '05-dialogue-portrait');
  await layoutAudit(page, 'dialogue');
  await clearDialogue(page);

  // Era shifts by key: 1000 -> 2300 -> 600 -> 1000
  const eras = [];
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('e');
    if (i === 0) {
      await page.waitForTimeout(330);
      await shot(page, '06-era-ripple');
    }
    await page.waitForTimeout(1500);
    await clearDialogue(page);
    eras.push(await world(page, (w) => w.state.era));
    if (i < 2) await shot(page, `07-village-${eras.at(-1)}`);
  }
  check('E cycles all three eras', new Set(eras).size === 3, eras.join(','));

  const visit = async (zone, era, name) => {
    await page.evaluate(([z, e]) => {
      const m = window.__CHRONO__.content.maps[z][e];
      window.__CHRONO__.teleport(z, e, m.spawn.x, m.spawn.y);
    }, [zone, era]);
    await page.waitForTimeout(1600);
    await clearDialogue(page);
    await shot(page, name);
  };
  await visit('terrace', 'e600', '08-grove-600');
  await visit('terrace', 'e1000', '09-terrace-1000');
  await visit('terrace', 'e2300', '10-terrace-2300');
  await visit('spire', 'e600', '11-spire-600');
  await visit('spire', 'e1000', '12-spire-1000');
  await visit('spire', 'e2300', '13-spire-2300');

  // Battle on the map
  await visit('terrace', 'e600', '14-before-battle');
  await page.evaluate(() => {
    const c = window.__CHRONO__;
    c.setLevel(5);
    const enc = Object.values(c.content.encounters).filter((e) => !e.boss).sort((a, b) => b.foes.length - a.foes.length)[0];
    c.startEncounter(enc.id);
  });
  await page.waitForFunction(() => !!window.__CHRONO__.combat);
  check('command wheel opens', (await untilCommand(page)) === 'command');
  await page.waitForTimeout(500);
  await shot(page, '15-battle-wheel');
  await layoutAudit(page, 'battle');

  await page.click(id('cmd-attack'));
  await page.waitForTimeout(200);
  if (await page.locator(id('target-confirm')).isVisible().catch(() => false)) await page.click(id('target-confirm'));
  await page.waitForFunction(() => {
    const p = window.__CHRONO__.combat.prompt();
    return p && p.msToBeat < 260;
  }, null, { polling: 'raf', timeout: 8000 }).catch(() => {});
  await shot(page, '16-battle-timing-ring');
  // Hold the on-screen button down: the pressed state must not move it off its spot.
  const spot = () => page.locator(id('timing-button')).boundingBox();
  const rest = await spot();
  if (rest) {
    await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(60);
    const held = await spot();
    check('timing button stays put while pressed', !!held && Math.abs(held.x - rest.x) < 4 && Math.abs(held.y - rest.y) < 6);
    await page.mouse.up();
  } else check('timing button is on screen', false);
  await untilCommand(page);

  // Timed hits until one grades
  for (let i = 0; i < 5; i += 1) {
    const c = await combat(page);
    if (c.stats.perfects + c.stats.goods > 0) break;
    if ((await untilCommand(page)) !== 'command') break;
    await attack(page);
    await page.waitForTimeout(700);
  }
  let c = await combat(page);
  check('timed hit scores', c.stats.perfects + c.stats.goods > 0, JSON.stringify(c.stats));

  // Fresh, longer fight for tech, parry and rewind
  await page.evaluate(() => {
    const x = window.__CHRONO__;
    x.setLevel(9);
    x.startEncounter(Object.values(x.content.encounters).find((e) => e.foes.some((f) => f.foe === 'cinderhorn')).id);
  });
  await page.waitForTimeout(600);
  await untilCommand(page);
  await page.click(id('cmd-tech'));
  await page.waitForTimeout(350);
  await shot(page, '17-battle-tech-list');
  await layoutAudit(page, 'tech list');
  const mp0 = await page.evaluate(() => window.__CHRONO__.combat.state.combatants.filter((x) => x.side === 'hero').reduce((s, h) => s + h.mp, 0));
  const techId = await page.evaluate(() => window.__CHRONO__.combat.availableTechs().find((t) => t.usable && !window.__CHRONO__.content.techs[t.techId].heal)?.techId);
  await page.locator(`[data-tech="${techId}"]`).first().click();
  await page.waitForTimeout(350);
  await shot(page, '18-battle-aoe-preview');
  if (await page.locator(id('target-confirm')).isVisible().catch(() => false)) await page.click(id('target-confirm'));
  await pressOnBeat(page, ['hit', 'bounce', 'triple', 'charge'], 5000);
  await page.waitForTimeout(150);
  await shot(page, '19-battle-tech-vfx');
  await page.waitForTimeout(1200);
  const mp1 = await page.evaluate(() => window.__CHRONO__.combat.state.combatants.filter((x) => x.side === 'hero').reduce((s, h) => s + h.mp, 0));
  check(`tech ${techId} spends MP`, mp1 < mp0, `${mp0} -> ${mp1}`);

  // Parry: defend turns until a foe swings
  for (let i = 0; i < 14; i += 1) {
    c = await combat(page);
    if (!c || c.stats.parries > 0 || ['victory', 'defeat', 'fled'].includes(c.phase)) break;
    if ((await untilCommand(page)) !== 'command') break;
    await attack(page);
    const k = await pressOnBeat(page, ['parry'], 2500);
    if (k) await page.waitForTimeout(60);
  }
  c = await combat(page);
  check('perfect parry scores', (c?.stats.parries ?? 0) > 0, JSON.stringify(c?.stats));
  await shot(page, '20-battle-after-parry');

  if ((await untilCommand(page)) === 'command') {
    c = await combat(page);
    check('rewind is offered', c.canRewind && c.rewind > 0);
    const before = c;
    await page.click(id('cmd-chrono'));
    await page.waitForTimeout(300);
    await shot(page, '21-battle-chrono-menu');
    await page.click(id('cmd-rewind'));
    await page.waitForTimeout(900);
    c = await combat(page);
    check('Chrono Rewind restores an earlier turn', c.rewind === before.rewind - 1 && c.turns < before.turns, `turns ${before.turns} -> ${c.turns}`);
    check('battle continues after rewind', (await untilCommand(page)) === 'command');
  } else check('battle still running for rewind', false);

  // Win a small fight for the victory panel
  await page.evaluate(() => {
    const x = window.__CHRONO__;
    x.setLevel(12);
    x.startEncounter(Object.values(x.content.encounters).filter((e) => !e.boss).sort((a, b) => a.foes.length - b.foes.length)[0].id);
  });
  await page.waitForTimeout(500);
  for (let i = 0; i < 20; i += 1) {
    if ((await untilCommand(page)) !== 'command') break;
    await attack(page);
    await page.waitForTimeout(900);
  }
  await page.waitForSelector(id('victory'), { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(900);
  check('victory panel appears', await page.locator(id('victory')).isVisible());
  await shot(page, '22-victory');
  await page.click(id('victory-continue')).catch(() => {});
  await page.waitForTimeout(700);
  await clearDialogue(page);

  // Party menu, every tab
  await page.keyboard.press('Escape');
  await page.waitForSelector(id('party-menu'));
  for (const tab of ['equip', 'items', 'techs', 'quests', 'bestiary', 'settings', 'save']) {
    await page.click(id(`tab-${tab}`));
    await page.waitForTimeout(200);
    await shot(page, `23-menu-${tab}`);
  }
  await layoutAudit(page, 'party menu');
  await page.click(id('save-now'));
  await page.waitForTimeout(300);
  const saved = await world(page, (w) => ({ zone: w.state.zone, era: w.state.era, level: w.state.heroes.vesper.level, gold: w.state.gold }));

  await page.reload();
  await page.waitForSelector(id('title-continue'));
  await page.waitForTimeout(300);
  await page.click(id('title-continue'));
  await page.waitForFunction(() => !!window.__CHRONO__?.world);
  await page.waitForTimeout(700);
  const loaded = await world(page, (w) => ({ zone: w.state.zone, era: w.state.era, level: w.state.heroes.vesper.level, gold: w.state.gold }));
  check('save survives a reload', JSON.stringify(saved) === JSON.stringify(loaded), JSON.stringify([saved, loaded]));

  // Landmarks after the cross-era puzzles are solved
  await page.evaluate(() => {
    for (const f of ['sunSeedObtained', 'sunSeedPlanted', 'windmillFixed']) window.__CHRONO__.setFlag(f, true);
  });
  for (const [zone, era, x, y, name] of [
    ['sunhearth', 'e1000', 7.5, 9.5, 'windmill'], ['terrace', 'e600', 14.5, 20.5, 'seedling'], ['terrace', 'e1000', 15.5, 18.5, 'canopy-bridge'],
    ['terrace', 'e1000', 15.5, 9.5, 'cinderhorn'], ['terrace', 'e2300', 15.5, 18.5, 'starbark-bridge'], ['terrace', 'e2300', 27.5, 7.5, 'relic-shrine'],
    ['spire', 'e600', 15.5, 9.5, 'rune-falls'], ['spire', 'e600', 6.5, 7.5, 'aethelgard'], ['spire', 'e2300', 15.5, 20.5, 'causeway'],
    ['spire', 'e2300', 22.5, 9.5, 'sanctum'],
  ]) {
    await page.evaluate(([z, e, px, py]) => window.__CHRONO__.teleport(z, e, px, py), [zone, era, x, y]);
    await page.waitForTimeout(1300);
    await clearDialogue(page);
    await shot(page, `30-${name}`);
  }
  for (const boss of ['cinderhorn', 'aethelgard', 'kronovore']) {
    await page.evaluate((b) => {
      const c = window.__CHRONO__;
      const m = Object.values(c.content.maps).flatMap((z) => Object.values(z)).find((q) => q.entities.some((e) => e.id === b));
      const e = m.entities.find((q) => q.id === b);
      c.teleport(m.zone, m.era, e.x, e.y + 2);
      c.startEncounter(b);
    }, boss);
    await page.waitForFunction(() => !!window.__CHRONO__.combat);
    await untilCommand(page);
    await page.waitForTimeout(500);
    await shot(page, `31-boss-${boss}`);
    await wheelAudit(page, boss);
  }

  for (const pack of ['topiary', 'hill', 'eclipse', 'kennel']) {
    await page.evaluate((p) => {
      const c = window.__CHRONO__;
      c.teleport('terrace', 'e1000', 15.5, 24.5);
      c.startEncounter(p);
    }, pack);
    await untilCommand(page);
    await page.click(id('cmd-attack'));
    await page.waitForTimeout(500);
    await shot(page, `32-pack-${pack}`);
  }

  // Active mode: a foe may cut in, but the open menu comes back
  await page.evaluate(() => {
    const c = window.__CHRONO__;
    const setup = c.world.encounterSetup('cinderhorn');
    c.game.battle({ ...setup, options: { ...setup.options, atbMode: 'active' } });
  });
  await untilCommand(page);
  await page.click(id('cmd-tech'));
  const kept = await page
    .waitForFunction(() => {
      const s = window.__CHRONO__.combat.state;
      window.__cut ||= s.action?.kind === 'foeSkill';
      return window.__cut && s.phase === 'command' ? document.querySelectorAll('[data-tech]').length > 0 : false;
    }, null, { timeout: 15000 })
    .then(() => true, () => false);
  check('Active mode keeps the open menu through a foe turn', kept);

  // Short landscape window
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => window.__CHRONO__.startEncounter('hill'));
  await untilCommand(page);
  await page.waitForTimeout(500);
  await shot(page, '33-landscape-battle');
  await layoutAudit(page, 'landscape battle');
  await wheelAudit(page, 'landscape');
  await page.setViewportSize({ width: 1280, height: 720 });

  // At rest, the whole party stays in view
  await page.evaluate(() => window.__CHRONO__.teleport('sunhearth', 'e1000', 15.5, 20.5));
  await page.waitForTimeout(900);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(700);
  await shot(page, '34-party-at-rest');

  const fps = await page.evaluate(
    () => new Promise((res) => {
      let n = 0;
      const t0 = performance.now();
      const f = (t) => (t - t0 > 2000 ? res(Math.round((n * 1000) / (t - t0))) : ((n += 1), requestAnimationFrame(f)));
      requestAnimationFrame(f);
    }),
  );
  console.log(`     ${fps} fps (software rendering)`);
  await ctx.close();
}

async function mobile(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  watch(page, 'mobile');
  await page.goto(url);
  await page.waitForSelector(id('title-new'));
  await page.waitForTimeout(900);
  await shot(page, 'm01-title');
  await layoutAudit(page, 'mobile title');
  await page.tap(id('title-new'));
  await page.waitForFunction(() => !!window.__CHRONO__?.world);
  await page.waitForTimeout(1900);
  await shot(page, 'm02-dialogue');
  await layoutAudit(page, 'mobile dialogue');
  for (let i = 0; i < 40 && (await world(page, (w) => !!w.dialogue)); i += 1) {
    await page.tap(id('dialogue-next')).catch(() => {});
    await page.waitForTimeout(120);
  }
  check('mobile: conversation finishes by touch', !(await world(page, (w) => !!w.dialogue)));
  await page.waitForTimeout(500);
  await shot(page, 'm03-village');
  await layoutAudit(page, 'mobile explore');
  await page.tap(id('touch-jump'));
  await page.waitForTimeout(160);
  check('mobile: jump button jumps', await world(page, (w) => w.body.pos.z > w.body.groundZ + 0.05));
  await page.waitForTimeout(600);

  await page.evaluate(() => {
    const x = window.__CHRONO__;
    const m = x.content.maps.terrace.e600;
    x.teleport('terrace', 'e600', m.spawn.x, m.spawn.y);
    x.setLevel(6);
  });
  await page.waitForTimeout(1200);
  await clearDialogue(page);
  await shot(page, 'm04-grove');
  await page.evaluate(() => {
    const x = window.__CHRONO__;
    x.startEncounter(Object.values(x.content.encounters).filter((e) => !e.boss).sort((a, b) => b.foes.length - a.foes.length)[0].id);
  });
  await page.waitForFunction(() => !!window.__CHRONO__.combat);
  await untilCommand(page);
  await page.waitForTimeout(500);
  await shot(page, 'm05-battle-wheel');
  await layoutAudit(page, 'mobile battle');
  await page.tap(id('cmd-attack'));
  await page.waitForTimeout(200);
  await shot(page, 'm06-battle-target');
  if (await page.locator(id('target-confirm')).isVisible().catch(() => false)) await page.tap(id('target-confirm'));
  await page.waitForFunction(() => {
    const p = window.__CHRONO__.combat.prompt();
    return p && p.msToBeat < 60;
  }, null, { polling: 'raf', timeout: 8000 }).catch(() => {});
  check('mobile: timing button is on screen', await page.locator(id('timing-button')).isVisible());
  await page.tap(id('timing-button')).catch(() => {});
  await shot(page, 'm07-battle-timing');
  await untilCommand(page);
  await page.tap(id('cmd-tech'));
  await page.waitForTimeout(300);
  await shot(page, 'm08-battle-tech');
  await layoutAudit(page, 'mobile tech list');

  // Packs: every foe readable, the arrow on its own target
  for (const pack of ['topiary', 'hill']) {
    await page.evaluate((p) => window.__CHRONO__.startEncounter(p), pack);
    await untilCommand(page);
    await page.tap(id('cmd-attack'));
    await page.waitForTimeout(500);
    await shot(page, `m08-pack-${pack}`);
  }

  await page.reload();
  await page.waitForSelector(id('title-new'));
  check('zone checkpoint offers Continue', await page.locator(id('title-continue')).isEnabled());
  await page.tap(id('title-new'));
  await page.tap(id('confirm'));
  await page.waitForTimeout(400);
  await page.waitForFunction(() => !!window.__CHRONO__?.world);
  for (let i = 0; i < 40 && (await world(page, (w) => !!w.dialogue)); i += 1) {
    await page.tap(id('dialogue-next')).catch(() => {});
    await page.waitForTimeout(120);
  }
  await page.tap(id('hud-menu'));
  await page.waitForSelector(id('party-menu'));
  await page.waitForTimeout(250);
  await shot(page, 'm09-menu');
  await page.tap(id('tab-settings'));
  await page.waitForTimeout(200);
  await shot(page, 'm10-settings');
  await layoutAudit(page, 'mobile menu');
  await ctx.close();
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const port = await freePort();
const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
const url = `http://127.0.0.1:${port}/?qa=1`;
let browser;
try {
  for (let i = 0; ; i += 1) {
    if (await fetch(url).then((r) => r.ok, () => false)) break;
    if (i > 80) throw new Error('vite preview did not start. Run `pnpm build` first.');
    await new Promise((r) => setTimeout(r, 125));
  }
  browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const only = process.argv[2];
  for (const [name, run] of [['desktop', desktop], ['mobile', mobile]]) {
    if (only && only !== name) continue;
    console.log(`\n== ${name}`);
    await run(browser, url).catch((e) => problems.push(`[${name}] aborted: ${e.stack || e}`));
  }
} catch (e) {
  problems.push(String(e.stack || e));
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
console.log(`\n${checks} checks, ${problems.length} problem(s)`);
for (const p of problems) console.log(` - ${p}`);
process.exit(problems.length ? 1 : 0);
