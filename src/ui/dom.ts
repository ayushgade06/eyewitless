type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown>;

/** Builds an element. Text always goes in as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k in el && typeof v !== 'string') (el as unknown as Props)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...(children as unknown[]).flat(9).filter((c) => c !== null && c !== undefined && c !== false).map((c) => (c instanceof Node ? c : String(c))));
  return el;
}

export type Kind = 'primary' | 'plain' | 'quiet';

/** A button that waits for its own action: it cannot be pressed twice, and it says it is busy. */
export function button(label: string, action: () => unknown, kind: Kind = 'plain', props: Props = {}): HTMLButtonElement {
  const b = h('button', { type: 'button', class: `btn btn-${kind}`, ...props }, h('span', {}, label));
  b.addEventListener('click', async () => {
    if (b.getAttribute('aria-busy') === 'true') return;
    const result = action();
    if (!(result instanceof Promise)) return;
    b.setAttribute('aria-busy', 'true');
    try { await result; } finally { b.removeAttribute('aria-busy'); }
  });
  return b;
}

export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function download(name: string, data: Blob): void {
  const url = URL.createObjectURL(data);
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
