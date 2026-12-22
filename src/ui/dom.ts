import { drawIcon, drawPortrait } from '../render';
import type { IconId, Mood, PortraitId, StatKey, Stats } from '../types';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, test?: string) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  if (test) node.dataset.testid = test;
  return node;
}
export const box = (cls = '', ...children: Node[]) => {
  const node = el('div', cls);
  node.append(...children);
  return node;
};
export const span = (text: string, cls = '') => el('span', cls, text);
export const label = (text: string) => el('div', 'label', text);
export const heading = (text: string) => el('h2', '', text);
export const para = (text: string) => el('p', '', text);
export function button(text: string, fn: () => void, id?: string, cls = '') {
  const b = el('button', cls, text, id);
  b.onclick = fn;
  return b;
}
export function portrait(id: PortraitId, size = 64, mood: Mood = 'neutral') {
  const node = el('canvas', 'portrait');
  node.width = node.height = size * 2;
  node.style.width = size + 'px';
  drawPortrait(node.getContext('2d')!, id, mood, size * 2, 0, false);
  return node;
}
export function icon(id: IconId, size = 28) {
  const node = el('canvas', 'icon');
  node.width = node.height = size * 2;
  node.style.width = size + 'px';
  drawIcon(node.getContext('2d')!, id, size * 2);
  return node;
}
export function bar(value: number, max: number, kind = 'hp') {
  const node = box('bar ' + kind, el('i'));
  fill(node, value, max);
  return node;
}
export function fill(node: Element, value: number, max: number) {
  (node.firstChild as HTMLElement).style.transform = 'scaleX(' + Math.max(0, Math.min(1, value / max)) + ')';
}
export const statLabel: Record<StatKey, string> = {
  maxHp: 'HP',
  maxMp: 'MP',
  atk: 'ATK',
  def: 'DEF',
  mag: 'MAG',
  res: 'RES',
  spd: 'SPD',
};
export function gains(stats: Partial<Stats>, before?: Stats) {
  const line = box('gains');
  for (const k of Object.keys(stats) as StatKey[]) {
    const n = stats[k]! - (before?.[k] ?? 0);
    if (n) line.append(span(statLabel[k] + ' ' + (n > 0 ? '+' : '') + n, n > 0 ? 'mint' : 'coral'));
  }
  return line;
}
export function rows(title: string, desc: string) {
  return box('stack', el('strong', '', title), span(desc, 'muted'));
}
export function focus(node?: HTMLElement | null) {
  node?.focus({ preventScroll: true });
  node?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
export function bindName(b: HTMLElement, name: string) {
  b.title = name;
  b.setAttribute('aria-label', name);
  return b;
}
