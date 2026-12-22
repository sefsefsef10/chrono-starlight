import { CONTENT as C } from '../data';
import {
  CombatSim,
  WorldSim,
  createBossRushSetup,
  createNewGame,
  createTrainingSetup,
  loadGame,
  loadSettings,
  saveGame,
  saveSettings,
  worldToIso,
} from '../engine';
import { AudioEngine } from '../audio';
import { GameRenderer } from '../render';
import {
  ERA_ORDER,
  HERO_IDS,
  MAX_LEVEL,
  SAVE_KEY,
  type BattleResult,
  type BattleSetup,
  type EndingDef,
  type EraId,
  type GameState,
  type IAudioEngine,
  type IRenderer,
  type IWorldSim,
  type StorageLike,
  type Vec2,
  type WorldEvent,
  type ZoneId,
} from '../types';
import { TitleScene } from './titleScene';
import { BattleView } from './battle';
import { Menu } from './menu';
import { bar, bindName, box, button, el, focus, heading, icon, label, para, portrait, rows, span } from './dom';

type Screen =
  | 'title'
  | 'explore'
  | 'dialogue'
  | 'battle'
  | 'menu'
  | 'bench'
  | 'shop'
  | 'dojo'
  | 'ending'
  | 'credits'
  | 'results'
  | 'victory'
  | 'defeat';
const movement = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'];
const RESULT_HOLD_MS = 1100;
const storage: StorageLike = {
  getItem(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* Private browsing. */
    }
  },
  removeItem(k) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* Private browsing. */
    }
  },
};
export class Game {
  storage = storage;
  settings = loadSettings(storage);
  canvas = el('canvas', 'world');
  ui = box('ui');
  private toast = el('output', 'plate toast');
  private ticker: { text: string; ms: number }[] = [];
  private scene = new TitleScene();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  renderer: IRenderer = new GameRenderer(this.canvas);
  audio: IAudioEngine = new AudioEngine();
  world: IWorldSim | null = null;
  fight: BattleView | null = null;
  get combat() {
    return this.fight?.sim ?? null;
  }
  screen: Screen = 'title';
  menu = new Menu(this);
  private modal: HTMLElement | null = null;
  private returnFocus?: HTMLElement;
  private ending?: EndingDef;
  private page = 0;
  private raf = 0;
  private last = 0;
  private now = 0;
  private time = 0;
  private held = new Set<string>();
  private shiftPending = false;
  private seen = new Set<string>();
  private target?: Vec2;
  private jump = false;
  private interact = false;
  private painted?: Screen;
  private stick = { x: 0, y: 0 };
  private pointer?: number;
  private typed = 0;
  private talk = span('');
  private next = button('', () => {});
  private hintButton = button('', () => {});
  private collapsed = innerWidth < 650;
  private events = new AbortController();
  topInset = 0;
  bottomInset = 0;
  rush = -1;
  private scores: BattleResult[] = [];
  constructor(root: HTMLElement) {
    root.replaceChildren(this.canvas, this.ui, this.toast);
    this.toast.setAttribute('aria-live', 'polite');
    this.toast.hidden = true;
  }
  start() {
    const signal = this.events.signal;
    this.preferences();
    this.resize();
    this.title();
    const unlock = () => this.audio.unlock();
    window.addEventListener('keydown', unlock, { once: true, signal });
    window.addEventListener('pointerdown', unlock, { once: true, signal });
    window.addEventListener('resize', this.resize, { signal });
    window.addEventListener('keydown', this.key, { signal });
    window.addEventListener(
      'keyup',
      (e) => {
        this.held.delete(e.key.toLowerCase());
        if (e.key === 'Shift' && this.shiftPending) {
          this.shiftPending = false;
          if (this.screen === 'explore' && !this.modal) this.shift(-1);
        }
      },
      { signal },
    );
    window.addEventListener('blur', () => this.release(), { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        this.release();
        this.last = 0;
        if (document.hidden) this.audio.suspend();
        else this.audio.resume();
      },
      { signal },
    );
    this.canvas.onpointerdown = (e) => {
      if (this.modal) return;
      if (this.screen === 'battle') {
        if (this.fight?.target) this.fight.pick(e.clientX, e.clientY);
        else if (this.combat?.state.phase === 'action') this.combat.press();
      } else if (this.screen === 'explore') {
        const p = this.renderer.project(this.world!.body.pos);
        const dx = e.clientX - p.x,
          dy = e.clientY - p.y;
        if (Math.hypot(dx, dy) < 24) {
          this.jump = true;
          return;
        }
        const a = this.renderer.unproject(e.clientX, e.clientY),
          b = this.renderer.unproject(p.x, p.y),
          pos = this.world!.body.pos;
        this.target = { x: pos.x + a.x - b.x, y: pos.y + a.y - b.y };
      } else if (this.screen === 'dialogue') this.next.click();
    };
    this.ui.addEventListener(
      'click',
      (e) => {
        if ((e.target as Element).closest('button')) this.audio.sfx('uiSelect');
      },
      { signal, capture: true },
    );
    if (new URLSearchParams(location.search).get('qa') === '1') this.qa();
    this.raf = requestAnimationFrame(this.frame);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    this.events.abort();
    this.audio.suspend();
    this.scene.clear();
  }
  private resize = () => {
    this.renderer.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio));
    this.measure();
  };
  private measure() {
    const top = this.ui.querySelector('.battle-top,.hud-top')?.getBoundingClientRect();
    const bottom = this.ui.querySelector('.battle-bottom,.hud-bottom,.dialogue')?.getBoundingClientRect();
    this.topInset = top ? top.bottom : 0;
    this.bottomInset = bottom ? innerHeight - bottom.top : 0;
  }
  private release() {
    this.held.clear();
    this.shiftPending = false;
    this.jump = this.interact = false;
    this.target = undefined;
    this.pointer = undefined;
    this.stick = { x: 0, y: 0 };
    this.ui.querySelector('.stick i')?.removeAttribute('style');
  }
  preferences() {
    saveSettings(storage, this.settings);
    const s = this.settings;
    this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    this.audio.setMuted(s.muted);
    this.ui.querySelectorAll('.sound').forEach((b) => {
      b.textContent = s.muted ? '♪ ×' : '♫';
      b.setAttribute('aria-label', s.muted ? 'Unmute' : 'Mute');
    });
  }
  private mute() {
    this.settings.muted = !this.settings.muted;
    this.preferences();
  }
  private sound() {
    return bindName(
      button(this.settings.muted ? '♪ ×' : '♫', () => this.mute(), 'hud-mute', 'square sound'),
      this.settings.muted ? 'Unmute' : 'Mute',
    );
  }
  private get touch() {
    return (
      this.settings.touchPad === 'on' ||
      (this.settings.touchPad === 'auto' &&
        (navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches))
    );
  }
  first(key: string) {
    const k = 'chrono-starlight/hint/' + key;
    if (this.seen.has(k) || storage.getItem(k)) return false;
    this.seen.add(k);
    storage.setItem(k, '1');
    return true;
  }
  notify(text: string, ms = 2750) {
    if (!this.ticker.some((t) => t.text === text)) this.ticker.push({ text, ms });
  }
  private frame = (stamp: number) => {
    this.raf = requestAnimationFrame(this.frame);
    if (document.hidden) return;
    const dt = this.last ? Math.max(0, Math.min(80, stamp - this.last)) : 0;
    this.now += dt;
    this.last = stamp;
    if (!this.modal) {
      if (this.screen === 'explore') this.walk(dt);
      if (this.screen === 'dialogue') this.write(dt);
      if (this.screen === 'battle') this.simulate(dt);
      // A victory may immediately queue an ending or a second conversation.
      // Leave those events pending until the player closes the rewards panel.
      if (this.world && !this.combat && this.screen !== 'ending' && this.screen !== 'credits') {
        const events = this.world.drainEvents();
        if (events.length) this.worldEvents(events);
        if (this.world.dialogue && this.screen === 'explore') this.go('dialogue');
      }
    }
    if (
      this.screen === 'title' ||
      this.screen === 'ending' ||
      this.screen === 'credits' ||
      this.screen === 'results'
    ) {
      this.time += dt;
      this.scene.draw(
        this.canvas,
        this.reduced.matches ? 0 : this.time,
        this.screen === 'ending' ? this.ending?.pages[this.page]?.era : undefined,
      );
    } else if (this.world) {
      if (this.screen === 'battle' || this.screen === 'dialogue') this.measure();
      const target = this.fight?.target;
      this.renderer.render({
        now: this.now,
        dtMs: dt,
        world: this.world,
        combat: this.combat,
        preview: this.fight?.preview ?? null,
        targetUid: this.combat?.state.phase === 'command' ? (target?.targetUid ?? null) : null,
        topInset: this.topInset,
        bottomInset: this.bottomInset,
        reducedMotion: this.reduced.matches,
      });
      if (this.screen === 'battle') this.fight?.position();
      if (this.screen === 'explore') this.updateHint();
    }
    const t = this.ticker[0];
    this.toast.hidden = !t || !!this.modal || !['explore', 'battle'].includes(this.screen);
    if (t && !this.toast.hidden) {
      if (this.toast.textContent !== t.text) this.toast.textContent = t.text;
      if ((t.ms -= dt) <= 0) this.ticker.shift();
    }
  };
  private walk(dt: number) {
    const key = (k: string, arrow: string) => Number(this.held.has(k) || this.held.has('arrow' + arrow));
    let dx = key('d', 'right') - key('a', 'left') + this.stick.x,
      dy = key('s', 'down') - key('w', 'up') + this.stick.y;
    const w = this.world!;
    if (dx || dy) this.target = undefined;
    if (this.target) {
      const pos = w.body.pos,
        x = this.target.x - pos.x,
        y = this.target.y - pos.y;
      if (Math.hypot(x, y) < 0.19) this.target = undefined;
      else {
        const v = worldToIso(x, y),
          len = Math.hypot(v.x, v.y);
        dx = v.x / len;
        dy = v.y / len;
      }
    }
    w.tick(dt, { dx, dy, jumpPressed: this.jump, interactPressed: this.interact });
    this.interact = this.jump = false;
  }
  private worldEvents(events: WorldEvent[]) {
    this.audio.handleWorldEvents(events);
    this.renderer.handleWorldEvents(events);
    let refresh = false;
    for (const e of events) {
      switch (e.type) {
        case 'battle':
          if (e.setup.boss) this.autosave();
          this.battle(e.setup);
          break;
        case 'shop':
          this.menu = new Menu(this);
          this.menu.shopId = e.shopId;
          this.go('shop', 'buy');
          break;
        case 'save':
          this.menu = new Menu(this);
          this.go('bench', 'rest');
          break;
        case 'dojo':
          this.go('dojo');
          break;
        case 'ending':
          this.ending = C.endings.find((d) => d.id === e.endingId)!;
          this.page = 0;
          storage.setItem('chrono-starlight/complete', '1');
          this.go('ending');
          break;
        case 'chest':
          this.notify(
            [e.itemId ? (e.qty ?? 1) + ' × ' + C.items[e.itemId]!.name : '', e.gold ? e.gold + ' G' : '']
              .filter(Boolean)
              .join(' · '),
          );
          refresh = true;
          break;
        case 'questUpdate':
          this.notify('Quest updated · ' + C.quests.find((q) => q.id === e.questId)?.name);
          refresh = true;
          break;
        case 'toast':
          this.notify(e.text);
          break;
        case 'zoneChange':
        case 'eraShift':
          if (e.type === 'zoneChange') this.autosave();
          this.target = undefined;
          this.audio.playTrack(this.world!.state.era);
          refresh = true;
          break;
        case 'flag':
        case 'healed':
          refresh = true;
          break;
      }
    }
    if (refresh && this.screen === 'explore') this.paint();
  }
  private simulate(dt: number) {
    const f = this.fight!,
      sim = f.sim;
    sim.update(dt);
    const events = sim.drainEvents();
    if (events.length) {
      this.renderer.handleCombatEvents(events, sim);
      this.audio.handleCombatEvents(events);
    }
    if (events.some((e) => e.type === 'rewind')) this.paint();
    f.update(events);
    const result = sim.result();
    if (!result) return;
    // Let the last blow and the victory pose play out. It also keeps a late timing press off the result panel.
    f.endMs += dt;
    if (result.outcome !== 'fled' && f.endMs < RESULT_HOLD_MS) return;
    if (this.rush < 0) f.levels = this.world!.applyBattleResult(sim.setup, result);
    if (result.outcome === 'fled') this.finishBattle();
    else this.go(result.outcome);
  }
  battle(setup: BattleSetup) {
    this.closeModal();
    this.renderer.reset();
    this.ticker = [];
    this.fight = new BattleView(this, new CombatSim(C, setup));
    this.go('battle');
  }
  finishBattle() {
    const r = this.combat!.result()!,
      boss = this.combat!.setup.boss;
    this.fight = null;
    this.renderer.reset();
    if (this.rush >= 0) {
      this.scores.push(r);
      if (r.outcome === 'victory' && this.rush + 1 < C.bossRush.encounterIds.length)
        this.startRush(this.rush + 1, r);
      else this.go('results');
      return;
    }
    if (r.outcome === 'defeat') this.world!.recoverAtBench();
    // Kronovore's fall rolls straight into the ending; the save stays just before him.
    else if (boss && !this.world!.state.flags.kronovoreDefeated) this.autosave();
    this.go(this.world!.dialogue ? 'dialogue' : 'explore');
  }
  private startRush(index = 0, carry: BattleResult | null = null) {
    if (!index) this.scores = [];
    this.rush = index;
    const setup = createBossRushSetup(C, index, carry, this.settings),
      state = createNewGame(C);
    Object.assign(state, { zone: setup.zone, era: setup.era, pos: { ...setup.center } });
    this.world = new WorldSim(C, state, this.settings);
    this.battle(setup);
  }
  save() {
    const state = this.world!.state;
    saveGame(storage, state);
    const ok = storage.getItem(SAVE_KEY) === JSON.stringify(state);
    this.audio.sfx(ok ? 'save' : 'uiDeny');
    return ok;
  }
  /** Quiet checkpoint on entering a zone, before a boss and after one. */
  private autosave() {
    if (this.world && this.rush < 0) saveGame(storage, this.world.state);
  }
  load() {
    const s = loadGame(storage, C);
    if (s) this.startWorld(s);
  }
  private startWorld(state?: GameState) {
    this.closeModal();
    this.scene.clear();
    this.fight = null;
    this.rush = -1;
    this.ticker = [];
    this.world = new WorldSim(C, state, this.settings);
    this.renderer.reset();
    if (!state) this.world.startDialogue(C.start.introDialogue);
    this.go(this.world.dialogue ? 'dialogue' : 'explore');
  }
  title() {
    this.closeModal();
    this.world = null;
    this.rush = -1;
    this.fight = null;
    this.time = 0;
    this.ticker = [];
    this.go('title');
  }
  private go(screen: Screen, id?: string) {
    this.release();
    this.screen = screen;
    if (screen === 'title' || screen === 'results') this.audio.playTrack('title');
    else if (screen === 'ending' || screen === 'credits') this.audio.playTrack('ending');
    else if (screen === 'victory') this.audio.playTrack('victory');
    else if (screen === 'battle') this.audio.playTrack(this.combat!.setup.boss ? 'boss' : 'battle');
    else if (screen !== 'defeat') this.audio.playTrack(this.world!.state.era);
    this.paint(id);
  }
  paint(id?: string) {
    this.ui.replaceChildren();
    // Redrawing the same screen must not replay its entrance.
    this.ui.className = 'ui ' + this.screen + '-screen' + (this.painted === this.screen ? ' still' : '');
    this.painted = this.screen;
    switch (this.screen) {
      case 'title':
        this.logo();
        break;
      case 'explore':
        this.hud();
        break;
      case 'dialogue':
        this.dialogue();
        break;
      case 'battle':
        this.fight!.show();
        break;
      case 'victory':
      case 'defeat':
        this.fight!.result();
        break;
      case 'shop':
      case 'bench':
      case 'menu':
        this.menu.show();
        break;
      case 'dojo':
        this.dojo();
        break;
      case 'results':
      case 'credits':
      case 'ending':
        this.finale();
        break;
    }
    this.measure();
    if (this.screen !== 'explore' && this.screen !== 'battle') this.focusId(id);
  }
  focusId(id?: string, fallback?: HTMLElement | null) {
    const scope = this.modal ?? this.ui;
    focus(
      (id ? scope.querySelector<HTMLElement>('[data-testid="' + CSS.escape(id) + '"]:enabled') : null) ??
        fallback ??
        scope.querySelector<HTMLElement>('button:enabled'),
    );
  }
  private logo() {
    const logo = box(
      'logo',
      box('flourish', span('✦')),
      el('div', 'chrono', 'Chrono'),
      el('h1', '', 'Starlight'),
      el('div', 'subtitle', 'Pendulum of Three Dawnings'),
    );
    const has = !!loadGame(storage, C);
    const journey = () => this.startWorld();
    const next = button('Continue', () => this.load(), 'title-continue');
    next.disabled = !has;
    const options = box(
      'title-options',
      button(
        'New Journey',
        () =>
          has
            ? this.ask('Begin a new journey?', 'The new journey replaces your save at the next checkpoint.', journey)
            : journey(),
        'title-new',
      ),
      next,
      button('Boss Rush', () => this.startRush(), 'title-bossrush'),
      button('Controls', () => this.help(), 'title-controls'),
    );
    const trophy = storage.getItem('chrono-starlight/complete');
    if (trophy) options.children[2]!.append(span(' ✦', 'gold'));
    this.ui.append(
      box('title-layout', logo, options),
      this.sound(),
      box('legend', span('↑ ↓   Select'), span('Enter   Confirm'), span('Esc   Back')),
    );
  }
  private hud() {
    const w = this.world!,
      s = w.state,
      e = C.eras[s.era];
    const place = button('', () => this.shift(1), 'hud-era', 'place');
    place.append(icon('gear', 30), rows(w.map.name, e.name + ' · ' + e.year));
    const eras = box('eras');
    for (const k of ERA_ORDER)
      eras.append(
        button(C.eras[k].year, () => this.toEra(k), 'era-' + k, 'era ' + k + (k === s.era ? ' selected' : '')),
      );
    const actions = box(
      'row',
      this.sound(),
      bindName(
        button('?', () => this.help(), 'hud-help', 'square'),
        'Controls',
      ),
      bindName(
        button('☰', () => this.party(), 'hud-menu', 'square'),
        'Party menu · Esc',
      ),
    );
    const top = box('hud-top', box('spread', place, actions), eras);
    const q = w.quests().find((q) => q.main && !q.done) ?? w.quests().find((q) => !q.done);
    if (q) {
      const tracker = button(
        '',
        () => {
          this.collapsed = !this.collapsed;
          this.paint();
        },
        'quest',
        'tracker',
      );
      tracker.append(span('✦  ' + (this.collapsed ? 'Quest  +' : q.name + '  −'), 'gold'));
      if (!this.collapsed) tracker.append(span(q.steps[q.stepIndex]!.text));
      top.append(tracker);
    }
    const team = box('plate mini-team');
    for (const id of HERO_IDS) {
      const hero = s.heroes[id];
      team.append(
        box('row', portrait(id, 37), box('stack', span(hero.hp + ' HP'), bar(hero.hp, w.heroStats(id).maxHp))),
      );
    }
    team.append(box('row gold', icon('coin', 21), span(String(s.gold))));
    const foot = box('hud-bottom', team);
    if (this.touch) {
      const pad = box('stick', el('i'));
      const move = (e: PointerEvent) => {
        if (this.pointer !== e.pointerId) return;
        const r = pad.getBoundingClientRect(),
          x = e.clientX - r.left - r.width / 2,
          y = e.clientY - r.top - r.height / 2;
        const len = Math.max(25, Math.hypot(x, y));
        this.stick = { x: x / len, y: y / len };
        (pad.firstChild as HTMLElement).style.transform =
          'translate(' + (x / len) * 32 + 'px,' + (y / len) * 32 + 'px)';
      };
      pad.onpointerdown = (e) => {
        this.pointer = e.pointerId;
        pad.setPointerCapture(e.pointerId);
        move(e);
      };
      pad.onpointermove = move;
      pad.onlostpointercapture = (e) => {
        if (this.pointer === e.pointerId) {
          this.pointer = undefined;
          this.stick = { x: 0, y: 0 };
          (pad.firstChild as HTMLElement).removeAttribute('style');
        }
      };
      foot.prepend(
        box(
          'touch',
          pad,
          box(
            'row',
            button('Talk', () => (this.interact = true), 'touch-interact'),
            button('Jump', () => (this.jump = true), 'touch-jump', 'primary'),
          ),
        ),
      );
    } else {
      foot.append(button('Jump', () => (this.jump = true), 'touch-jump', 'mouse-jump'));
    }
    this.hintButton = button('', () => (this.interact = true), 'hint', 'hint');
    this.hintButton.hidden = true;
    this.ui.append(top, this.hintButton, foot);
    if (this.first('move'))
      this.notify(this.touch ? 'Drag to move · Tap Jump to climb' : 'WASD or arrows to move · Z to jump');
    if (this.first('era'))
      this.notify(this.touch ? 'Tap a year to shift eras' : 'Tap a year or press E to shift eras');
  }
  private updateHint() {
    const hint = this.world!.hint(),
      b = this.hintButton;
    b.hidden = !hint;
    if (!hint) return;
    if (this.first('talk')) this.notify(this.touch ? 'Tap a prompt to interact' : 'Enter or F to interact');
    const text = (this.touch ? '' : 'F · ') + (hint.verb === 'Talk' ? 'Talk to' : hint.verb) + ' ' + hint.name;
    if (b.textContent !== text) b.textContent = text;
    const p = this.renderer.project(hint.pos);
    b.style.left = Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, p.x - b.offsetWidth / 2)) + 'px';
    b.style.top =
      Math.max(this.topInset + 3, Math.min(innerHeight - this.bottomInset - b.offsetHeight - 3, p.y - 148)) + 'px';
  }
  private shift(dir: number) {
    this.toEra(ERA_ORDER[(ERA_ORDER.indexOf(this.world!.state.era) + 3 + dir) % 3]!);
  }
  private toEra(era: EraId) {
    if (this.world!.state.era !== era && !this.world!.shiftEra(era)) this.notify('No safe landing in this era');
  }
  private party() {
    this.menu = new Menu(this);
    this.go('menu', 'tab-equip');
  }
  private dialogue() {
    const d = this.world!.dialogue!,
      n = d.node;
    this.typed = this.reduced.matches ? n.text.length : 0;
    this.talk = el('span', 'words');
    this.next = button('Next  ›', () => this.advance(), 'dialogue-next', 'primary');
    const choices = box('choices');
    d.choices.forEach((o, i) =>
      choices.append(button(o.text, () => this.advance(o.index), i ? 'choice-' + i : 'first-choice')),
    );
    choices.hidden = true;
    const content = box('stack', label(n.speaker), this.talk, choices, this.next);
    const panel = box('panel dialogue', portrait(n.portrait, 112, n.mood), content);
    panel.dataset.testid = 'dialogue';
    this.ui.append(panel);
    this.write(0);
  }
  private write(dt: number) {
    const d = this.world!.dialogue;
    if (!d) return;
    const prev = Math.floor(this.typed / 3);
    this.typed = Math.min(d.node.text.length, this.typed + dt / 24);
    const text = d.node.text.slice(0, this.typed);
    if (this.talk.textContent !== text) this.talk.textContent = text;
    if (Math.floor(this.typed / 3) > prev) this.audio.voice(d.node.portrait);
    if (this.typed >= d.node.text.length && d.choices.length && this.next.parentElement) {
      const options = this.next.previousElementSibling as HTMLElement;
      if (options.hidden) {
        this.next.hidden = true;
        this.next.removeAttribute('data-testid');
        options.hidden = false;
        (options.firstChild as HTMLElement).dataset.testid = 'dialogue-next';
        this.focusId('dialogue-next');
      }
    }
  }
  private advance(choice?: number) {
    const w = this.world!,
      d = w.dialogue!;
    if (this.typed < d.node.text.length) {
      this.typed = d.node.text.length;
      this.write(0);
      return;
    }
    if (d.choices.length) {
      if (choice === undefined) return;
      w.choose(choice);
    } else w.advanceDialogue();
    this.go(w.dialogue ? 'dialogue' : 'explore', 'dialogue-next');
  }
  private dojo() {
    const panel = box(
      'panel stack',
      heading('Clockwork dojo'),
      rows('Timed hit', 'Press Space or tap as the ring meets the target.'),
      rows('Double', 'Nova Edge strikes twice. Release, then press again for the second flash.'),
      rows('Bounce', 'Use Sky Bounce and tap on every landing to stay airborne.'),
      rows('Parry', 'Watch your hero during enemy strikes. Press on impact to counter.'),
      para('Practice costs nothing. Choose Chrono → Flee to leave.'),
      button(
        'Practice',
        () => {
          const setup = createTrainingSetup(this.world!, C);
          for (const h of setup.heroes)
            if (h.heroId === 'vesper') h.techs = [...new Set([...h.techs, 'skyBounce', 'novaEdge'] as const)];
          this.battle(setup);
        },
        'practice',
        'primary',
      ),
      button('Leave', () => this.back()),
    );
    this.ui.append(box('veil', panel));
  }
  private finale() {
    const panel = box('panel story stack');
    if (this.screen === 'ending') {
      const e = this.ending!,
        p = e.pages[this.page]!;
      panel.append(
        label(e.name + ' · ' + (this.page + 1) + ' / ' + e.pages.length),
        heading(p.title),
        para(p.text),
        button(
          'Next  ›',
          () => {
            if (++this.page >= e.pages.length) this.go('credits');
            else this.paint();
          },
          'ending-next',
          'primary',
        ),
      );
    } else {
      if (this.screen === 'results') {
        panel.append(
          heading('Boss Rush'),
          label(this.scores.every((r) => r.outcome === 'victory') ? 'All dawns restored' : 'Run complete'),
        );
        this.scores.forEach((r, i) =>
          panel.append(
            rows(
              'Battle ' + (i + 1) + ' · ' + r.outcome,
              r.stats.turns + ' turns · ' + r.stats.perfects + ' perfect · ' + r.stats.parries + ' parries',
            ),
          ),
        );
      } else
        panel.append(
          label('The end'),
          heading('Chrono Starlight'),
          para('Starring Vesper, Pip & Lyra'),
          para('With the people of Sunhearth and one very patient scarecrow.'),
          para('Thank you for playing.'),
          label('✦ Boss Rush unlocked'),
        );
      panel.append(button('Return to title', () => this.title(), 'return-title', 'primary'));
    }
    this.ui.append(panel);
  }
  private dialog(content: HTMLElement) {
    this.release();
    this.returnFocus = document.activeElement as HTMLElement;
    this.ui.inert = true;
    this.modal = box('veil modal', content);
    this.modal.setAttribute('role', 'dialog');
    this.modal.setAttribute('aria-modal', 'true');
    this.ui.after(this.modal);
    this.focusId();
  }
  private closeModal() {
    this.modal?.remove();
    this.modal = null;
    this.ui.inert = false;
    this.returnFocus?.focus({ preventScroll: true });
    this.returnFocus = undefined;
  }
  ask(title: string, text: string, yes: () => void) {
    this.dialog(
      box(
        'panel stack',
        heading(title),
        para(text),
        button('Cancel', () => this.closeModal()),
        button(
          'Confirm',
          () => {
            this.closeModal();
            yes();
          },
          'confirm',
          'primary',
        ),
      ),
    );
  }
  help() {
    this.dialog(
      box(
        'panel help stack',
        box(
          'spread',
          heading('Controls'),
          button('Back', () => this.closeModal(), undefined, 'primary'),
        ),
        rows('WASD · Arrows', 'Walk or select. Click the ground to walk, or drag the touch stick.'),
        rows('Space · Z', 'Jump. Near a prompt, Space interacts and Z still jumps. Both confirm in menus.'),
        rows('Enter · F', 'Interact, confirm or advance text. Press once to reveal the whole line.'),
        rows('E · Shift', 'Step forward or back through eras, or tap a year.'),
        rows('1–4 · Tab', 'Choose a command or list entry. Tab switches ready heroes.'),
        rows('Space · Click · Tap', 'Press as the ring closes for a timed hit or parry. Mash only during charge.'),
        rows('X · Esc', 'Party menu or back. Open Save to record a journey.'),
        rows('M · ?', 'Mute or show controls.'),
      ),
    );
  }
  back() {
    if (this.modal) this.closeModal();
    else if (this.screen === 'explore') this.party();
    else if (['menu', 'bench', 'shop', 'dojo'].includes(this.screen)) this.go('explore');
    else if (this.screen === 'battle') this.fight!.back();
    else if (this.screen === 'results' || this.screen === 'credits') this.title();
    else if (this.screen === 'dialogue') this.write(1e6);
  }
  private key = (e: KeyboardEvent) => {
    if (e.key !== 'Shift') this.shiftPending = false;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase(),
      move = movement.includes(k),
      confirm = [' ', 'z', 'enter', 'f'].includes(k);
    if (e.target instanceof HTMLInputElement && ['arrowleft', 'arrowright', 'home', 'end'].includes(k)) return;
    if (
      !move &&
      !confirm &&
      !['tab', 'shift', 'e', '?', 'm', 'x', 'escape', '1', '2', '3', '4', 'pageup', 'pagedown'].includes(k)
    )
      return;
    if (k === 'shift' && (this.modal || this.screen !== 'explore')) return;
    e.preventDefault();
    if (e.repeat && !move) return;
    if (k === 'm') {
      this.mute();
      if (this.screen === 'menu' && this.menu.tab === 'settings' && !this.modal) this.paint('mute');
      return;
    }
    if (k === 'escape' || k === 'x') {
      this.back();
      return;
    }
    if (k === '?') {
      if (this.modal) this.closeModal();
      else this.help();
      return;
    }
    if (!this.modal) {
      if (this.screen === 'explore') {
        if (move) this.held.add(k);
        else if (k === 'e') this.shift(1);
        else if (k === 'shift')
          this.shiftPending = true; // Ignore Shift used for ? or other chords.
        else if (k === 'z' || (k === ' ' && !this.world!.hint())) this.jump = true;
        else if (confirm) this.interact = true;
        return;
      }
      if (this.screen === 'battle') {
        const f = this.fight!;
        if (f.sim.state.phase !== 'command') {
          if (confirm && f.sim.state.phase === 'action') f.sim.press();
          return;
        }
        if (k === 'tab') {
          f.cycle();
          return;
        }
        if (move && f.target) {
          f.turn(['arrowleft', 'arrowup', 'a', 'w'].includes(k) ? -1 : 1);
          return;
        }
      }
    }
    const host = this.modal ?? this.ui;
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('button:enabled,input')).filter(
      (b) => b.offsetWidth > 0,
    );
    const active = document.activeElement as HTMLElement;
    const index = nodes.indexOf(active);
    if (confirm) {
      if (index >= 0) active.click();
      else nodes[0]?.click();
      return;
    }
    if (k === 'pageup' || k === 'pagedown') {
      const panel = host.querySelector('.paper,.options,.panel');
      panel?.scrollBy(0, (k === 'pageup' ? -1 : 1) * panel.clientHeight * 0.7);
      return;
    }
    if (/[1-4]/.test(k)) {
      const group = host.querySelector('.options,.choices:not([hidden])') ?? host;
      group.querySelectorAll('button')[+k - 1]?.click();
      return;
    }
    if (!move && k !== 'tab') return;
    const dir = ['w', 'a', 'arrowleft', 'arrowup'].includes(k) || e.shiftKey ? -1 : 1;
    const paper = host.querySelector('.paper,.panel');
    if (
      move &&
      paper &&
      paper.scrollHeight > paper.clientHeight &&
      ((this.screen === 'menu' && ['quests', 'techs', 'bestiary'].includes(this.menu.tab)) ||
        nodes.length === 1) &&
      ['w', 's', 'arrowup', 'arrowdown'].includes(k)
    ) {
      const old = paper.scrollTop;
      paper.scrollTop += dir * 90;
      if (old !== paper.scrollTop) return;
    }
    // On the party tabs, Down enters the current page while Left/Right
    // stays on the tab bar. Tab always follows the complete focus order.
    if (active.closest('.tabs') && ['arrowdown', 's'].includes(k)) {
      const first = host.querySelector<HTMLElement>('.paper button:enabled,.paper input');
      if (first) {
        focus(first);
        return;
      }
    }
    if (
      active.closest('.paper') &&
      ['arrowup', 'w'].includes(k) &&
      active === host.querySelector('.paper button:enabled,.paper input')
    ) {
      focus(host.querySelector<HTMLElement>('.tabs .selected'));
      return;
    }
    const next = nodes[(index + dir + nodes.length) % nodes.length];
    focus(next);
    this.audio.sfx('uiMove');
  };
  private qa() {
    const g = this;
    Object.assign(window, {
      __CHRONO__: {
        game: g,
        content: C,
        get world() {
          return g.world;
        },
        get combat() {
          return g.combat;
        },
        get screen() {
          return g.screen;
        },
        teleport(zone: ZoneId, era: EraId, x: number, y: number) {
          const s = g.world?.state ?? createNewGame(C);
          g.startWorld(s);
          g.world!.apply([{ type: 'warp', zone, era, x, y }]);
          g.paint();
        },
        setFlag(flag: string, value = true) {
          g.world!.apply([{ type: 'setFlag', flag, value }]);
        },
        startEncounter(id: string) {
          if (!g.world) g.startWorld(createNewGame(C));
          g.rush = -1;
          g.battle(g.world!.encounterSetup(id));
        },
        giveItem(itemId: string, qty = 1) {
          g.world!.apply([{ type: 'giveItem', itemId, qty }]);
        },
        setLevel(n: number) {
          const w = g.world!;
          for (const id of HERO_IDS) {
            const h = w.state.heroes[id];
            h.level = Math.min(MAX_LEVEL, Math.max(1, n));
            h.xp = 0;
            const st = w.heroStats(id);
            h.hp = st.maxHp;
            h.mp = st.maxMp;
          }
          if (g.screen === 'explore') g.paint();
        },
      },
    });
  }
}
