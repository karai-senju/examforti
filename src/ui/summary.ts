// Run summary (docs/design.md §5); app.progress.run is the finished run.
import type { Question, Run } from '../data/types.ts';
import { isCorrect, summarise, wrongSet } from '../engine/practice.ts';
import type { App } from './app.ts';
import { h, icon } from './dom.ts';
import { countUp, showHome, startRun } from './home.ts';
import { showScreen } from './screen.ts';

/** The questions answered wrong in this run, in run order. Skipped ones are not wrong. */
export function wrongInRun(questions: Question[], run: Run): Question[] {
  const byNumber = new Map(questions.map((q) => [q.number, q]));
  return run.order.flatMap((n) => {
    const q = byNumber.get(n);
    return q && run.selected[n] && !isCorrect(q, run.selected[n]) ? [q] : [];
  });
}

/** h() for SVG. */
function s(tag: string, attrs: Record<string, string | number>, ...children: Node[]): SVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  el.append(...children);
  return el;
}

const AROUND = 452; // 2π × radius 72

export function showSummary(app: App): void {
  const { questions } = app.data;
  const run = app.progress.run!;
  const { total, answered, right, wrong, percent } = summarise(questions, run);
  const retry = wrongInRun(questions, run);
  const wrongTotal = wrongSet(questions, app.progress).length;

  const score = h('span', {}, '0');
  countUp(score, percent);
  const circle = { cx: 80, cy: 80, r: 72 };
  const arc = s('circle', { ...circle, class: 'fg' });
  if (!percent) arc.setAttribute('hidden', ''); // a round cap would still draw a dot
  const ring = h(
    'div',
    { class: 'ring', role: 'img', 'aria-label': `Skor ${percent}%` },
    s(
      'svg',
      { viewBox: '0 0 160 160' },
      s('linearGradient', { id: 'ring-g', x1: 0, y1: 0, x2: 1, y2: 1 }, s('stop', { offset: 0 }), s('stop', { offset: 1 })),
      s('circle', { ...circle, class: 'bg' }),
      arc,
    ),
    h('div', { class: 'n', 'aria-hidden': 'true' }, h('div', {}, score, '%', h('small', {}, 'skor'))),
  );
  const stat = (value: number, name: string, tone = '') => h('div', { class: 'stat' }, h('b', { class: tone }, String(value)), h('span', {}, name));

  showScreen(
    h(
      'section',
      { 'aria-labelledby': 's-h' },
      h(
        'div',
        { class: 'stagger summary' },
        h('h1', { id: 's-h', tabindex: '-1', 'data-focus': true }, 'Latihan selesai 🎉'),
        ring,
        h('div', { class: 'stats' }, stat(right, 'Benar', 'ok'), stat(wrong, 'Salah', 'bad'), stat(total - answered, 'Dilewati')),
        h('p', { class: 'muted small' }, `Skor = benar ÷ jumlah soal sesi (${right} ÷ ${total}). Soal yang dilewati dihitung belum dijawab.`),
        h(
          'div',
          { class: 'retry' },
          h('h2', {}, 'Perlu diulang'),
          h(
            'ul',
            { class: 'list' },
            ...(retry.length
              ? retry.map((q) =>
                  h('li', {}, icon('x'), h('span', {}, h('b', {}, `#${q.number}`), ` · ${q.stem.length > 70 ? `${q.stem.slice(0, 70)}…` : q.stem}`)),
                )
              : [h('li', {}, 'Tidak ada soal salah di sesi ini.')]),
          ),
        ),
        h(
          'div',
          { class: 'actions' },
          // The whole wrong set, same as on home, not only this run's mistakes.
          h(
            'button',
            { class: 'btn primary block', type: 'button', disabled: !wrongTotal, onclick: () => startRun(app, 'wrong') },
            icon('redo'),
            'Ulangi yang salah',
            h('span', { class: 'badge' }, String(wrongTotal)),
          ),
          h('button', { class: 'btn block', type: 'button', onclick: () => showHome(app) }, icon('home'), 'Kembali ke beranda'),
        ),
      ),
    ),
  );
  arc.getBoundingClientRect(); // lay out empty first so the stroke transitions
  arc.style.strokeDashoffset = String(AROUND * (1 - percent / 100));
}
