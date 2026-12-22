import { CONTENT as C } from '../data';
import {
  ERA_ORDER,
  ERA_SHIFT_ECHO_COST,
  MAX_STAR_ECHO,
  type BattleCommand,
  type CombatEvent,
  type Combatant,
  type ICombatSim,
  type LevelUp,
  type StatusId,
  type TechId,
  type TimingPrompt,
} from '../types';
import { bar, box, button, el, fill, gains, heading, icon, label, para, portrait, rows, span } from './dom';
import type { Game } from './game';

function write(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

const STATUS_NAMES: Record<StatusId, string> = {
  slow: 'Slow', haste: 'Haste', burn: 'Burn', stun: 'Stunned', guardUp: 'Guard up', guardDown: 'Guard down',
  atkUp: 'Attack up', regen: 'Regen',
};
type Page = 'wheel' | 'tech' | 'item' | 'chrono' | 'era' | 'target';
type Aim = Extract<BattleCommand, { type: 'attack' | 'tech' | 'item' }>;
const timingText = (p: TimingPrompt) => {
  if (p.kind === 'charge') return 'MASH! ' + p.count + '/' + p.max;
  if (p.kind === 'bounce') return 'BOUNCE! ×' + (p.count + 1);
  if (p.kind === 'triple') return 'TRIPLE! ' + p.count + '/3';
  if (p.kind === 'parry') return 'PARRY!';
  return 'SPACE / CLICK!';
};
export class BattleView {
  page: Page = 'wheel';
  target: Aim | null = null;
  levels: LevelUp[] = [];
  /** Time spent on the battlefield since the outcome was decided. */
  endMs = 0;
  private prev: Page = 'wheel';
  private targets: Combatant[] = [];
  private signature = '';
  private active: string | null = null;
  private choice = box();
  private card = box();
  private boss = box();
  private field = span('');
  private echo = span('');
  private rewind = span('');
  private meters: (() => void)[] = [];
  private timing = button('', () => {}, 'timing-button', 'timing');
  private cue = span('');
  private hint = span('');
  private progress = bar(0, 1, 'beat');
  private lesson = '';
  constructor(
    private g: Game,
    readonly sim: ICombatSim,
  ) {}
  get preview() {
    return this.target ? this.sim.preview(this.target) : null;
  }
  show() {
    const { sim, g } = this,
      s = sim.state;
    const hud = box('battle-bottom');
    hud.dataset.testid = 'battle-hud';
    const team = box('squad');
    this.meters = [];
    for (const h of s.combatants.filter((a) => a.heroId)) {
      const hp = span('', 'mint'),
        mp = span('', 'blue'),
        atb = bar(0, 100, 'atb'),
        life = bar(h.hp, h.stats.maxHp),
        mana = bar(h.mp, h.stats.maxMp, 'mp');
      const status = span('', 'status'),
        gauge = span('', 'gauge');
      atb.title = 'Active Time Battle';
      atb.setAttribute('aria-label', 'ATB');
      const member = box(
        'member',
        portrait(h.heroId!, 58),
        box(
          'stack',
          box('spread', el('strong', '', h.name), gauge),
          box('vitals', hp, mp),
          life,
          mana,
          atb,
          status,
        ),
      );
      team.append(member);
      this.meters.push(() => {
        member.classList.toggle('active', h.uid === s.activeUid);
        member.classList.toggle('ko', h.ko);
        write(hp, 'HP ' + h.hp);
        write(mp, 'MP ' + h.mp);
        write(gauge, h.atb >= 100 ? 'Ready' : 'ATB ' + Math.floor(h.atb));
        write(status, h.ko ? 'Fallen' : h.statuses.map((v) => STATUS_NAMES[v.id] + ' ' + v.turns).join(' · '));
        fill(life, h.hp, h.stats.maxHp);
        fill(mana, h.mp, h.stats.maxMp);
        fill(atb, h.atb, 100);
        atb.classList.toggle('full', h.atb >= 100);
      });
    }
    const boss = s.combatants.find((a) => a.foeId && C.foes[a.foeId].boss);
    const top = box('battle-top');
    if (boss) {
      const hp = span(''),
        life = bar(0, 1, 'boss-hp');
      this.boss = box('plate boss', box('spread', span(boss.name), hp), life);
      this.meters.push(() => {
        write(hp, boss.hp + ' / ' + boss.stats.maxHp);
        fill(life, boss.hp, boss.stats.maxHp);
      });
      top.append(this.boss);
    }
    this.card = box('plate callout');
    top.append(this.card);
    const data = box('resources', this.field, this.echo, this.rewind);
    this.timing.append(this.cue, this.progress, this.hint);
    this.cue.dataset.testid = 'timing-banner';
    this.timing.onpointerdown = (e) => {
      e.preventDefault();
      this.sim.press();
    };
    this.choice = box('commands');
    const area = box('action-space', this.choice, this.timing);
    hud.append(area, box('battle-plate', data, team));
    g.ui.append(top, hud);
    this.signature = '';
    this.update([]);
  }
  update(events: CombatEvent[]) {
    const s = this.sim.state;
    for (const fn of this.meters) fn();
    write(this.field, C.eras[s.fieldEra].year + (s.fieldRounds ? ' · ' + s.fieldRounds + 't' : ''));
    write(this.echo, '✦ ' + (innerWidth < 550 ? 'Echo' : 'Star Echoes') + ' ' + s.starEcho + '/' + MAX_STAR_ECHO);
    write(this.rewind, '↶ Rewind ' + s.rewindCharges);
    for (const e of events) {
      if (e.type === 'bossPhase') this.card.replaceChildren(label(e.name), para(e.line));
      if (e.type === 'actionStart')
        this.card.replaceChildren(label(e.name), ...(e.telegraph ? [span(e.telegraph)] : []));
    }
    const training = this.sim.setup.training;
    if (s.phase === 'command' && training)
      write(this.card, 'Dojo · Try Sky Bounce or Nova Edge. Chrono → Flee to finish.');
    if (s.phase === 'intro' && !this.card.childElementCount)
      this.card.replaceChildren(
        label(this.sim.setup.firstStrike === 'jump' ? 'First strike!' : training ? 'Training' : 'Encounter'),
      );
    this.card.hidden =
      !['intro', 'phaseShift', 'action'].includes(s.phase) && !(training && s.phase === 'command');
    const p = this.sim.prompt();
    const lastBeat = s.action?.beats.findLast((b) => b.landed || b.grade);
    this.timing.hidden = !p && !lastBeat;
    if (!p && lastBeat) {
      this.timing.classList.remove('now');
      write(this.cue, (lastBeat.grade ?? 'miss').toUpperCase());
      fill(this.progress, 0, 1);
    }
    if (p) {
      const beat = p.kind === 'charge' || Math.abs(p.msToBeat) <= p.perfectMs;
      this.timing.classList.toggle('now', beat);
      write(this.cue, timingText(p));
      if (!this.lesson) {
        const key = p.kind === 'parry' ? 'parry' : 'hit';
        if (training || this.g.first(key))
          this.lesson =
            p.kind === 'parry'
              ? 'Guard as the ring closes'
              : p.kind === 'bounce'
                ? 'Press on each landing'
                : p.kind === 'charge'
                  ? 'Tap rapidly'
                  : (s.action?.beats.length ?? 0) > 1
                    ? 'One press per impact'
                    : 'Press as the ring closes';
      }
      write(this.hint, this.lesson);
      fill(
        this.progress,
        p.kind === 'charge' ? p.count : Math.max(0, 600 - p.msToBeat),
        p.kind === 'charge' ? p.max : 600,
      );
    } else if (s.phase !== 'action') this.lesson = '';
    // In Active mode a foe may cut in while a menu is open: the same hero gets the same menu back.
    if (s.phase === 'command') {
      if (s.activeUid !== this.active) {
        this.page = 'wheel';
        this.target = null;
      }
      this.active = s.activeUid;
      if (this.target && this.signature === '') this.retarget();
    }
    const sig =
      s.phase === 'command' ? [this.page, s.activeUid, s.ready.join(), this.target?.targetUid].join('/') : '';
    if (sig !== this.signature) {
      this.signature = sig;
      this.commands();
    }
  }
  position() {
    if (this.page !== 'wheel' || this.sim.state.phase !== 'command') return;
    const hero = this.sim.state.combatants.find((a) => a.uid === this.active);
    if (!hero || !this.choice.classList.contains('wheel')) return;
    const { x, y } = this.g.renderer.project(hero.pos);
    const rect = this.choice.parentElement!.getBoundingClientRect();
    const w = this.choice.offsetWidth,
      h = this.choice.offsetHeight;
    if (rect.width >= 900 || (innerHeight < 530 && rect.width >= 600)) {
      // Prefer the side nearest the caster, then avoid occluding other units.
      const points = this.sim.state.combatants
        .filter((c) => !c.ko)
        .map((c) => ({
          ...this.g.renderer.project(c.pos),
          boss: c.foeId && C.foes[c.foeId].boss,
        }));
      const k = innerHeight < 530 ? 0.75 : 1; // Short screens draw smaller sprites.
      const choices = [
        [x - w - 77, y - h * 0.65],
        [x + 64, y - h * 0.65],
        [x - w / 2, y - h - 138],
        [x - w / 2, y + 36],
        [rect.left, y - h * 0.65],
        [rect.right - w - 28, y - h * 0.65],
        [rect.right - w - 28, y + 36],
        [rect.right - w - 28, rect.bottom - h - 8],
        [rect.left, rect.bottom - h - 8],
      ].map(([a, b], i) => {
        const left = Math.max(rect.left, Math.min(rect.right - w - 28, a!));
        const top = Math.max(this.g.topInset + 4, Math.min(rect.bottom - h - 8, b!));
        const hits = points.filter(
          (p) =>
            p.x + k * (p.boss ? 116 : 45) > left &&
            p.x - k * (p.boss ? 116 : 45) < left + w + 22 &&
            p.y + 10 > top &&
            p.y - k * (p.boss ? 220 : 104) < top + h,
        );
        return { left, top, score: hits.length * 1000 + i + Math.hypot(left - a!, top - b!) / 55 };
      });
      const best = choices.sort((a, b) => a.score - b.score)[0]!;
      this.choice.style.left = Math.round(best.left - rect.left) + 'px';
      this.choice.style.top = Math.round(best.top - rect.top) + 'px';
    } else {
      this.choice.style.left = '';
      this.choice.style.top = '';
    }
  }
  private open(page: Page, id?: string) {
    this.page = page;
    if (page !== 'target') this.target = null;
    this.signature = '';
    this.update([]);
    if (id) this.g.focusId(id);
  }
  back() {
    if (this.page === 'target')
      this.open(
        this.prev,
        this.prev === 'wheel'
          ? 'cmd-attack'
          : this.target?.type === 'tech'
            ? this.target.techId
            : this.target?.type === 'item'
              ? this.target.itemId
              : '',
      );
    else if (this.page === 'era') this.open('chrono', 'cmd-era');
    else if (this.page !== 'wheel') this.open('wheel', 'cmd-' + this.page);
    else this.g.help();
  }
  cycle() {
    this.sim.cycleActive();
    this.open('wheel');
  }
  private issue(cmd: BattleCommand) {
    if (this.sim.command(cmd)) {
      this.target = null;
      this.page = 'wheel';
      this.update([]);
    } else this.g.notify(this.sim.whyNot(cmd) ?? 'Unavailable');
  }
  /** Drop targets that fell while the menu was hidden. */
  private retarget() {
    const cmd = this.target!;
    this.targets = this.candidates(cmd);
    if (!this.targets.length) this.back();
    else if (!this.targets.some((t) => t.uid === cmd.targetUid)) cmd.targetUid = this.targets[0]!.uid;
  }
  private candidates(cmd: Aim) {
    const use = cmd.type === 'item' ? C.items[cmd.itemId]?.use : undefined;
    const kind = cmd.type === 'tech' ? C.techs[cmd.techId].target : use?.target;
    const friendly = kind === 'allAllies' || kind === 'ally';
    return this.sim.state.combatants.filter((t) => (t.side === 'hero') === friendly && t.ko === !!use?.revive);
  }
  private aim(cmd: Aim) {
    this.targets = this.candidates(cmd);
    if (!this.targets.length) {
      this.g.notify('No valid targets');
      return;
    }
    this.prev = this.page;
    this.target = { ...cmd, targetUid: this.targets[0]!.uid };
    this.open('target');
  }
  turn(dir: number) {
    if (!this.target) return;
    const n = this.targets.length,
      i = this.targets.findIndex((t) => t.uid === this.target?.targetUid);
    this.target.targetUid = this.targets[(i + n + dir) % n]!.uid;
    this.open('target');
  }
  pick(x: number, y: number) {
    if (!this.target) return;
    let best = Infinity,
      chosen: Combatant | undefined;
    for (const a of this.targets) {
      const p = this.g.renderer.project(a.pos),
        dist = Math.hypot(x - p.x, y - p.y + 26);
      if (dist < best && dist < (this.sim.setup.boss ? 102 : 64)) {
        best = dist;
        chosen = a;
      }
    }
    if (chosen) this.issue({ ...this.target, targetUid: chosen.uid });
  }
  private commands() {
    const c = this.choice,
      s = this.sim.state;
    c.replaceChildren();
    c.className = 'commands';
    c.removeAttribute('style');
    if (s.phase !== 'command') return;
    const a = s.combatants.find((a) => a.uid === s.activeUid)!;
    if (this.page === 'wheel') {
      c.classList.add('wheel');
      const actions = ['Attack', 'Tech', 'Item', 'Chrono'] as const;
      actions.forEach((name, i) => {
        const k = name.toLowerCase();
        const b = button(
          name,
          () => (i === 0 ? this.aim({ type: 'attack', targetUid: '' }) : this.open(k as Page)),
          'cmd-' + k,
          'cmd',
        );
        b.prepend(span(String(i + 1), 'key'));
        c.append(b);
      });
      const change = button(a.name, () => this.cycle(), 'cycle', 'cycle');
      change.title = 'Next ready hero · Tab';
      c.append(change);
    } else if (this.target) {
      const cmd = this.target,
        t = this.targets.find((t) => t.uid === cmd.targetUid)!;
      c.classList.add('aim', 'plate');
      const estimate = this.preview?.estimate.map((e) => Math.round(e.amount)).join(' + ');
      c.append(
        box(
          'spread',
          button('‹', () => this.turn(-1), 'prev', 'square'),
          rows(t.name, 'HP ' + t.hp + (estimate ? ' · Est. ' + estimate : '')),
          button('›', () => this.turn(1), 'next', 'square'),
        ),
        box(
          'row',
          button('Back', () => this.back()),
          button('Confirm', () => this.issue(cmd), 'target-confirm', 'primary'),
        ),
      );
    } else {
      c.classList.add('plate', 'list');
      const list = box('options');
      c.append(
        box(
          'spread',
          label(a.name + ' · ' + this.page),
          button('Back', () => this.back(), 'cmd-back'),
        ),
        list,
      );
      const option = (title: string, desc: string, id: string, act: () => void, why?: string | null) => {
        const b = button('', act, id, 'entry');
        b.disabled = !!why;
        b.append(rows(title, why || desc));
        list.append(b);
        return b;
      };
      if (this.page === 'tech') {
        for (const entry of this.sim.availableTechs()) {
          const t = C.techs[entry.techId],
            mp = s.fieldEra === 'e2300' ? Math.ceil(t.mpCost / 2) : t.mpCost;
          const b = option(
            t.name + ' · ' + mp + ' MP',
            t.desc,
            t.id,
            () => this.aim({ type: 'tech', techId: t.id }),
            entry.reason,
          );
          b.dataset.tech = t.id;
          if (t.heroes.length > 1) b.append(box('partners', ...t.heroes.map((h) => portrait(h, 30))));
        }
      } else if (this.page === 'item') {
        for (const [k, n] of Object.entries(s.items)) {
          const item = C.items[k]!;
          if (n && item.use)
            option(item.name + ' ×' + n, item.desc, k, () =>
              this.aim({ type: 'item', itemId: k, targetUid: '' }),
            ).prepend(icon(item.icon));
        }
        if (!list.childElementCount) list.append(para('No battle items.'));
      } else if (this.page === 'chrono') {
        option('Era-Shift', ERA_SHIFT_ECHO_COST + ' Star Echoes', 'cmd-era', () => this.open('era'));
        for (const [type, title, desc] of [
          ['rewind', 'Rewind', 'Undo the last turn'],
          ['wait', 'Wait', 'Let a partner catch up for a team tech'],
          ['defend', 'Defend', 'Brace for impact'],
          ['flee', 'Flee', 'Leave the battle'],
        ] as const) {
          option(title, desc, 'cmd-' + type, () => this.issue({ type }), this.sim.whyNot({ type }));
        }
      } else {
        for (const era of ERA_ORDER) {
          const cmd = { type: 'eraShift', era } as const;
          option(C.eras[era].name, C.eras[era].blurb, 'shift-' + era, () => this.issue(cmd), this.sim.whyNot(cmd));
        }
      }
    }
    this.g.focusId(
      this.target ? 'target-confirm' : undefined,
      c.querySelector('.options button:enabled') ?? c.querySelector('button'),
    );
  }
  result() {
    const g = this.g,
      r = this.sim.result()!;
    const win = r.outcome === 'victory',
      p = box(
        'panel result',
        label(g.rush >= 0 ? 'Boss Rush · ' + (g.rush + 1) : C.eras[this.sim.state.fieldEra].name),
        heading(win ? 'Victory' : 'Defeat'),
      );
    p.dataset.testid = win ? 'victory' : 'defeat';
    if (win) {
      const party = box('team');
      for (const h of r.heroes)
        party.append(box('stack', portrait(h.heroId, 68, 'happy'), span(C.heroes[h.heroId].name)));
      p.append(party);
      if (g.rush < 0)
        p.append(
          box(
            'rewards',
            span('+' + r.xp + ' XP'),
            span('+' + r.gold + ' G'),
            ...r.drops.map((id) => span(C.items[id]!.name)),
          ),
        );
      for (const u of this.levels) {
        const learned = u.newTechs.map((k) => C.techs[k as TechId].name);
        p.append(
          box(
            'level',
            label(C.heroes[u.heroId].name + ' · Lv. ' + u.from + ' → ' + u.to),
            gains(u.gains),
            ...(learned.length ? [para('Learned ' + learned.join(', '))] : []),
          ),
        );
      }
    }
    const s = r.stats;
    p.append(
      para(
        s.perfects +
          ' perfect · ' +
          s.goods +
          ' good · ' +
          s.parries +
          (s.parries === 1 ? ' parry' : ' parries') +
          ' · ' +
          s.turns +
          (s.turns === 1 ? ' turn' : ' turns'),
      ),
    );
    if (win) p.append(button('Continue', () => g.finishBattle(), 'victory-continue', 'primary'));
    else
      p.append(
        button('Retry this battle', () => g.battle(this.sim.setup), 'retry', 'primary'),
        button(g.rush >= 0 ? 'End Boss Rush' : 'Return to bench', () => g.finishBattle(), 'recover'),
      );
    g.ui.append(box('veil', p));
  }
}
