// Question grid dialog (docs/design.md §4): every question, with its latest answer.
import type { Progress, Question } from '../data/types.ts';
import { isCorrect } from '../engine/practice.ts';
import { openDialog } from './dialog.ts';
import { h, icon } from './dom.ts';

export function cellState(q: Question, progress: Progress, currentNumber: number) {
  const latest = progress.answers[q.number];
  const status = latest ? (isCorrect(q, latest.selected) ? ('right' as const) : ('wrong' as const)) : null;
  const marked = progress.bookmarks.includes(q.number);
  const current = q.number === currentNumber;
  const words = [status === 'right' ? 'benar' : status ? 'salah' : 'belum dijawab', marked && 'ditandai', current && 'saat ini'];
  return { status, marked, current, label: [`Soal ${q.number}`, ...words.filter(Boolean)].join(', ') };
}

/** `choose` runs once the dialog has closed, so it can take focus away from the opener. */
export function openGrid(questions: Question[], progress: Progress, currentNumber: number, choose: (n: number) => void): void {
  const cells = questions.map((q) => {
    const { status, marked, current, label } = cellState(q, progress, currentNumber);
    const cell = h(
      'button',
      {
        class: ['cell', status, marked && 'bm', current && 'cur'].filter(Boolean).join(' '),
        type: 'button',
        'aria-label': label,
        'aria-current': current && 'true',
        onclick: () => {
          dialog.addEventListener('close', () => choose(q.number), { once: true });
          dialog.close();
        },
      },
      String(q.number),
      status && icon(status === 'right' ? 'check' : 'x'),
    );
    return cell;
  });
  const key = (name: string, tone: string, mark?: 'check' | 'x') =>
    h('span', {}, h('i', { class: tone, 'aria-hidden': 'true' }, mark && icon(mark)), name);
  const dialog = openDialog(
    'Daftar soal',
    h('div', { class: 'grid' }, ...cells),
    h('div', { class: 'legend' }, key('Belum', ''), key('Benar', 'r', 'check'), key('Salah', 'w', 'x'), key('Ditandai', 'b'), key('Saat ini', 'c')),
  );
  dialog.querySelector('.cur')?.scrollIntoView({ block: 'nearest' });
}
