import { CONTENT as C } from '../data';
import { loadGame } from '../engine';
import { HERO_IDS, ERA_ORDER, type ItemDef, type EquipSlot, type HeroId, type StatKey, type TimingKind } from '../types';
import { box, button, el, gains, heading, icon, label, para, portrait, rows, span, statLabel } from './dom';
import type { Game } from './game';

const tabs = {
  equip: 'Equip',
  items: 'Items',
  techs: 'Techs',
  quests: 'Quests',
  bestiary: 'Bestiary',
  settings: 'Settings',
  save: 'Save',
};
type Tab = keyof typeof tabs;
// Bounce, charge and triple techs already explain their rhythm.
const TIMING_WORDS: Record<TimingKind, string> = {
  single: ' Press once.',
  double: ' Press twice.',
  triple: '',
  bounce: '',
  charge: '',
  none: '',
};
const slots: EquipSlot[] = ['weapon', 'armor', 'relic'];
export class Menu {
  tab: Tab = 'equip';
  hero: HeroId = 'vesper';
  slot: EquipSlot = 'weapon';
  shopId = '';
  selling = false;
  note = '';
  private scroll = 0;
  constructor(private g: Game) {}
  private get w() {
    return this.g.world!;
  }
  private get state() {
    return this.w.state;
  }
  private get inventory() {
    return Object.keys(this.state.items)
      .filter((k) => this.state.items[k])
      .map((k) => C.items[k]!);
  }
  private redraw(note = '', id?: string) {
    this.note = note;
    this.scroll = this.g.ui.querySelector('.paper')?.scrollTop ?? 0;
    this.g.paint(id ?? (document.activeElement as HTMLElement)?.dataset.testid);
  }
  private change(tab: Tab) {
    this.tab = tab;
    this.note = '';
    this.scroll = 0;
    this.g.paint('tab-' + tab);
  }
  show() {
    const shop = this.g.screen === 'shop',
      bench = this.g.screen === 'bench';
    const name = shop ? C.shops[this.shopId]!.name : bench ? 'Rest at the bench' : 'Party';
    const back = button('×', () => this.g.back(), 'menu-close', 'square');
    back.setAttribute('aria-label', 'Close');
    const head = box(
      'spread',
      heading(name),
      box('row', icon('coin', 23), span(this.state.gold + ' G', 'gold'), back),
    );
    const panel = box('panel menu', head);
    if (!shop && !bench) panel.dataset.testid = 'party-menu';
    const nav = el('nav', 'tabs');
    if (shop) {
      for (const sell of [false, true])
        nav.append(
          button(
            sell ? 'Sell' : 'Buy',
            () => {
              this.selling = sell;
              this.scroll = 0;
              this.note = '';
              this.g.paint(sell ? 'sell' : 'buy');
            },
            sell ? 'sell' : 'buy',
            sell === this.selling ? 'selected' : '',
          ),
        );
    } else if (!bench) {
      for (const k of Object.keys(tabs) as Tab[])
        nav.append(button(tabs[k], () => this.change(k), 'tab-' + k, this.tab === k ? 'selected' : ''));
    }
    if (!bench) panel.append(nav);
    const paper = box('paper');
    if (shop) this.shop(paper);
    else if (bench) this.save(paper, true);
    else {
      if (['equip', 'techs', 'items'].includes(this.tab)) this.heroes(paper);
      this[this.tab](paper);
    }
    panel.append(paper);
    if (this.note) panel.append(el('div', 'note', this.note));
    this.g.ui.append(box('veil', panel));
    paper.scrollTop = this.scroll;
  }
  private heroes(p: HTMLElement) {
    const team = box('team');
    for (const id of HERO_IDS) {
      const h = this.state.heroes[id];
      const b = button(
        '',
        () => {
          this.hero = id;
          this.redraw();
        },
        'pick-' + id,
        id === this.hero ? 'selected' : '',
      );
      b.append(portrait(id, 49), rows(C.heroes[id].name, 'Lv. ' + h.level));
      team.append(b);
    }
    const h = this.state.heroes[this.hero],
      s = this.w.heroStats(this.hero),
      xp = this.w.xpToNext(this.hero);
    p.append(
      team,
      box(
        'gains',
        span('HP ' + h.hp + '/' + s.maxHp, 'mint'),
        span('MP ' + h.mp + '/' + s.maxMp, 'blue'),
        span(xp.need ? 'XP ' + xp.have + '/' + xp.need : 'MAX', 'gold'),
      ),
    );
  }
  private equip(p: HTMLElement) {
    const id = this.hero,
      h = this.state.heroes[id],
      st = this.w.heroStats(id);
    const stats = box('gains');
    for (const k of Object.keys(st) as StatKey[])
      if (!k.startsWith('max')) stats.append(span(statLabel[k] + ' ' + st[k]));
    const current = box('gear');
    for (const slot of slots) {
      const key = h.equip[slot],
        item = key ? C.items[key] : null;
      const b = button(
        '',
        () => {
          this.slot = slot;
          this.redraw();
        },
        'slot-' + slot,
        slot === this.slot ? 'selected' : '',
      );
      b.append(label(slot), span(item?.name ?? 'Empty'));
      if (item?.equip?.perkText) b.append(span(item.equip.perkText, 'muted'));
      current.append(b);
    }
    p.append(stats, current, label('Change ' + this.slot));
    for (const i of this.inventory) {
      if (!i.equip?.heroes.includes(id) || i.equip.slot !== this.slot) continue;
      const b = button(
        '',
        () =>
          this.redraw(
            this.w.equip(id, this.slot, i.id) ? i.name + ' equipped' : 'Cannot equip',
            'slot-' + this.slot,
          ),
        'equip-' + i.id,
        'entry',
      );
      b.append(icon(i.icon), rows(i.name, i.equip.perkText || i.desc), this.diff(i, id));
      p.append(b);
    }
    if (h.equip[this.slot]) {
      const remove = button(
        'Remove ' + C.items[h.equip[this.slot]!]!.name,
        () => {
          this.w.equip(id, this.slot, null);
          this.redraw('Removed', 'slot-' + this.slot);
        },
        'remove',
        'entry',
      );
      remove.append(gains(this.w.equipPreview(id, this.slot, null), st));
      p.append(remove);
    } else if (!p.querySelector('.entry')) p.append(para('No matching gear in the pack.'));
  }
  private diff(i: ItemDef, id: HeroId) {
    return gains(this.w.equipPreview(id, i.equip!.slot, i.id), this.w.heroStats(id));
  }
  private items(p: HTMLElement) {
    p.append(label('Use on ' + C.heroes[this.hero].name));
    for (const i of this.inventory) {
      const usable = i.use && i.use.target !== 'enemy';
      const b = button(
        '',
        () => this.redraw(this.w.useItem(i.id, this.hero) ? 'Used ' + i.name : 'No effect', 'pick-' + this.hero),
        'use-' + i.id,
        'entry',
      );
      b.disabled = !usable;
      b.append(
        icon(i.icon),
        rows(i.name + ' ×' + this.state.items[i.id], i.desc),
        span(
          usable ? (i.use?.target === 'allAllies' ? 'All' : 'Use') : i.kind === 'consumable' ? 'Battle' : i.kind,
          'gold',
        ),
      );
      p.append(b);
    }
    if (!this.inventory.length) p.append(para('Your pack is empty.'));
  }
  private techs(p: HTMLElement) {
    const learned = this.w.learnedTechs();
    for (const combo of [false, true]) {
      p.append(label(combo ? 'Combos · Every partner needs full ATB' : 'Solo techs'));
      for (const t of Object.values(C.techs)) {
        if (t.heroes.length > 1 !== combo || !t.heroes.includes(this.hero)) continue;
        const ready = learned.includes(t.id);
        const partners = t.heroes.map((id) => C.heroes[id].name).join(' + ');
        p.append(
          box(
            'entry',
            rows(t.name + ' · ' + t.mpCost + ' MP', t.desc + TIMING_WORDS[t.timing] + (combo ? ' · ' + partners : '')),
            span(ready ? t.element : 'Lv. ' + t.unlockLevel, ready ? 'mint' : 'gold'),
          ),
        );
      }
    }
  }
  private quests(p: HTMLElement) {
    for (const q of this.w.quests()) {
      p.append(label(q.done ? 'Complete' : q.main ? 'Main quest' : 'Side quest'), rows(q.name, q.summary));
      for (const s of q.steps.slice(0, q.stepIndex + 1))
        p.append(
          el(
            'p',
            s.done ? 'muted' : 'gold',
            (s.done ? '✓ ' : '◆ ') + (s.eraHint ? C.eras[s.eraHint].year + ' · ' : '') + s.text,
          ),
        );
    }
    p.append(label('Era clues'));
    for (const id of ERA_ORDER) {
      const e = C.eras[id];
      p.append(rows(e.year + ' · ' + e.name, e.blurb));
    }
  }
  private bestiary(p: HTMLElement) {
    const seen = Object.values(C.foes).filter((f) => this.state.bestiary[f.id]?.seen);
    p.append(label('Discovered ' + seen.length + ' / ' + Object.keys(C.foes).length));
    if (!seen.length) p.append(para('Encounter foes to record their strengths and weaknesses.'));
    for (const f of seen) {
      const b = this.state.bestiary[f.id]!;
      p.append(
        box(
          'entry',
          box(
            'stack',
            rows(f.name + ' · Lv. ' + f.level, f.bio),
            span(
              'HP ' +
                f.stats.maxHp +
                ' · Weak to ' +
                (f.weak.join(', ') || 'nothing') +
                ' · Resists ' +
                (f.resist.join(', ') || 'nothing'),
              'gold',
            ),
            span('Seen ' + b.seen + ' · Beaten ' + b.beaten),
          ),
        ),
      );
    }
  }
  private settings(p: HTMLElement) {
    const g = this.g,
      s = g.settings;
    const toggle = (text: string, id: string, value: string, fn: () => void) => {
      const b = button(
        '',
        () => {
          fn();
          g.preferences();
          this.redraw();
        },
        id,
        'spread',
      );
      b.append(span(text), span(value, 'gold'));
      p.append(b);
    };
    toggle('Battle clock', 'clock', s.atbMode, () => (s.atbMode = s.atbMode === 'wait' ? 'active' : 'wait'));
    p.append(para('Wait pauses the clock during commands. Active keeps foes moving.'));
    toggle('Relaxed timing', 'relax', s.relaxedTiming ? 'On' : 'Off', () => (s.relaxedTiming = !s.relaxedTiming));
    toggle(
      'Touch D-pad',
      'pad',
      s.touchPad,
      () => (s.touchPad = s.touchPad === 'auto' ? 'on' : s.touchPad === 'on' ? 'off' : 'auto'),
    );
    toggle('Mute', 'mute', s.muted ? 'On' : 'Off', () => (s.muted = !s.muted));
    for (const key of ['musicVolume', 'sfxVolume'] as const) {
      const range = el('input');
      range.type = 'range';
      range.min = '0';
      range.max = '100';
      range.value = String(s[key] * 100);
      const value = span(range.value + '%', 'gold');
      range.oninput = () => {
        value.textContent = range.value + '%';
        s[key] = +range.value / 100;
        g.preferences();
      };
      const row = el('label', 'spread');
      row.append(span(key === 'musicVolume' ? 'Music' : 'Effects'), range, value);
      p.append(row);
    }
  }
  private save(p: HTMLElement, bench = false) {
    const g = this.g,
      s = this.state;
    if (bench)
      p.append(
        button(
          'Rest & restore party',
          () => {
            this.w.rest();
            this.redraw('Party restored · Return point set');
          },
          'rest',
        ),
      );
    p.append(
      label('Current journey'),
      rows(
        this.w.map.name + ' · ' + C.eras[s.era].year,
        'Lv. ' + s.heroes.vesper.level + ' · ' + Math.floor(s.playMs / 60000) + ' min',
      ),
    );
    const saved = loadGame(g.storage, C);
    p.append(
      button(
        'Save now',
        () => this.redraw(g.save() ? 'Journey saved' : 'Storage unavailable. Save failed.'),
        'save-now',
        'primary',
      ),
    );
    if (saved) {
      p.append(
        label('Saved journey'),
        para(
          C.maps[saved.zone][saved.era].name +
            ' · Lv. ' +
            saved.heroes.vesper.level +
            ' · ' +
            Math.floor(saved.playMs / 60000) +
            ' min',
        ),
        button(
          'Load save',
          () => g.ask('Load last save?', 'Unsaved progress will be lost.', () => g.load()),
          'load',
        ),
      );
    }
    p.append(
      button(
        'Quit to title',
        () => g.ask('Return to title?', 'Unsaved progress will be lost.', () => g.title()),
        'quit',
      ),
    );
  }
  private shop(p: HTMLElement) {
    const shop = C.shops[this.shopId]!,
      sell = this.selling;
    p.append(para(shop.greeting));
    const stock = sell
      ? this.inventory.filter((i) => i.kind !== 'key')
      : shop.stock.filter((i) => this.w.test(i.when)).map((i) => C.items[i.itemId]!);
    if (!stock.length) p.append(para('Nothing to trade.'));
    for (const i of stock) {
      const price = sell ? Math.floor(i.price / 2) : i.price;
      const b = button(
        '',
        () => {
          if (sell ? this.w.sell(i.id) : this.w.buy(i.id)) {
            this.g.audio.sfx('coin');
            this.redraw((sell ? 'Sold ' : 'Bought ') + i.name);
          } else this.redraw('Trade unavailable');
        },
        'trade-' + i.id,
        'entry',
      );
      const info = rows(i.name + ' ×' + (this.state.items[i.id] ?? 0), i.desc);
      if (i.equip) {
        if (i.equip.perkText && i.equip.perkText !== i.desc) info.append(span(i.equip.perkText, 'gold'));
        for (const id of i.equip.heroes) {
          const change = this.diff(i, id);
          if (change.childElementCount) info.append(box('row', span(C.heroes[id].name), change));
        }
      }
      b.disabled = !sell && price > this.state.gold;
      b.append(icon(i.icon), info, span(price + ' G', 'gold'));
      p.append(b);
    }
  }
}
