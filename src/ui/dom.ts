// Tiny DOM helpers. No innerHTML anywhere: strings become text nodes.

/** h('button', { class: 'btn', onclick }, 'Teks'). `on*` are listeners, the rest attributes; false/undefined are skipped. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: (Node | string | false | null | undefined)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === false || value === undefined) continue;
    if (name.startsWith('on')) el.addEventListener(name.slice(2), value as EventListener);
    else el.setAttribute(name, value === true ? '' : String(value));
  }
  el.append(...children.filter((c) => c instanceof Node || typeof c === 'string'));
  return el;
}

// One 2px line icon set (Lucide style), from design/mockup.html.
const ICONS = {
  cap: 'M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5',
  lock: 'M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7a4 4 0 0 1 8 0v4',
  alert: 'M12 4l9 16H3zM12 10v4M12 17.5v.01',
  redo: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  play: 'M7 4l13 8-13 8z',
  bm: 'M6 4h12v17l-6-4-6 4z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  home: 'M4 11l8-7 8 7v9H5z',
  zoom: 'M5 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M20 20l-4.5-4.5M11 8v6M8 11h6',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
};

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'i');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** Short status message; the #toast live region is in index.html. */
export function toast(message: string): void {
  const el = document.querySelector('#toast')!;
  el.textContent = message;
  // Above the practice screen's bottom bar, wherever it sits: stuck to the edge, or mid-page on a short question.
  const nav = document.querySelector('.nav');
  (el as HTMLElement).style.bottom = nav ? `${innerHeight - nav.getBoundingClientRect().top + 8}px` : '';
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2200);
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
