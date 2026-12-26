// Home screen (docs/design.md §2).
import type { Progress, Question, RunSelection } from '../data/types.ts';
import { buildRun, isCorrect, wrongSet } from '../engine/practice.ts';
import { reset, save, type App } from './app.ts';
import { openDialog } from './dialog.ts';
import { h, icon, reducedMotion } from './dom.ts';
import { showPractice } from './practice.ts';
import { showScreen } from './screen.ts';

export function homeStats(questions: Question[], progress: Progress) {
  const answered = questions.filter((q) => progress.answers[q.number]);
  const total = questions.length;
  const { run } = progress;
  return {
    total,
    answered: answered.length,
    right: answered.filter((q) => isCorrect(q, progress.answers[q.number].selected)).length,
    wrong: wrongSet(questions, progress).length,
    bookmarked: questions.filter((q) => progress.bookmarks.includes(q.number)).length,
    percent: total ? Math.round((100 * answered.length) / total) : 0,
    /** Question number "Lanjutkan" returns to, or null when there is no unfinished run. */
    continueAt: run?.order[run.position] ?? null,
  };
}

export function countUp(el: HTMLElement, to: number): void {
  if (!to || reducedMotion()) {
    el.textContent = String(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / 700);
    el.textContent = String(Math.round(to * t));
    if (t < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** A new run over `selection`, straight into practice. */
export function startRun(app: App, selection: RunSelection): void {
  const opts = { selection, shuffleQuestions: app.shuffle, shuffleOptions: app.shuffle, seed: Date.now() };
  save(app, { ...app.progress, run: buildRun(app.data.questions, app.progress, opts) });
  showPractice(app);
}

export function showHome(app: App): void {
  const { questions, exam } = app.data;
  const stats = homeStats(questions, app.progress);

  const stat = (value: number, name: string, tone = '') => {
    const number = h('b', { class: tone }, '0');
    countUp(number, value);
    return h('div', { class: 'stat' }, number, h('span', {}, name));
  };
  const counted = (selection: RunSelection, count: number, ...content: (Node | string)[]) =>
    h(
      'button',
      { class: 'btn block', type: 'button', disabled: !count, onclick: () => startRun(app, selection) },
      ...content,
      h('span', { class: 'badge' }, String(count)),
    );

  const fill = h('i');
  const resume = stats.continueAt !== null;
  const primary = h(
    'button',
    { class: 'btn primary block', type: 'button', onclick: () => (resume ? showPractice(app) : startRun(app, 'all')) },
    icon('play'),
    resume ? `Lanjutkan dari soal #${stats.continueAt}` : 'Mulai latihan',
  );
  const wrong = counted('wrong', stats.wrong, 'Ulangi yang salah');
  const shuffle = h(
    'button',
    {
      class: 'switch',
      type: 'button',
      role: 'switch',
      'aria-checked': String(app.shuffle),
      onclick: () => {
        app.shuffle = !app.shuffle;
        shuffle.setAttribute('aria-checked', String(app.shuffle));
      },
    },
    h('span', {}, h('b', {}, 'Acak urutan soal & opsi'), h('br'), h('span', { class: 'muted small' }, 'Huruf opsi diberi label ulang di layar')),
    h('span', { class: 't', 'aria-hidden': 'true' }),
  );
  const askReset = () => {
    const dialog = openDialog(
      'Reset progres?',
      h('p', { class: 'muted' }, 'Semua jawaban dan tanda di browser ini akan dihapus. Tindakan ini tidak bisa dibatalkan.'),
      h(
        'div',
        { class: 'two' },
        h('button', { class: 'btn', type: 'button', onclick: () => dialog.close() }, 'Batal'),
        h(
          'button',
          {
            class: 'btn danger tint',
            type: 'button',
            onclick: () => {
              dialog.close();
              reset(app);
              showHome(app);
              // The opener was re-rendered away: focus its replacement.
              document.querySelector<HTMLElement>('[data-reset]')?.focus();
            },
          },
          'Ya, reset',
        ),
      ),
    );
  };

  showScreen(
    h(
      'section',
      { 'aria-labelledby': 'h-h' },
      h(
        'div',
        { class: 'stagger' },
        h(
          'div',
          { class: 'hero' },
          h('div', { class: 'logo' }, icon('cap')),
          h('div', {}, h('h1', { id: 'h-h', tabindex: '-1', 'data-focus': true }, exam), h('p', {}, `Latihan ${stats.total} soal · semua tersimpan di browser ini`)),
        ),
        h(
          'div',
          {},
          h(
            'div',
            { class: 'stats', role: 'group', 'aria-label': 'Ringkasan progres' },
            stat(stats.answered, 'Terjawab'),
            stat(stats.right, 'Benar', 'ok'),
            stat(stats.bookmarked, 'Ditandai', 'warn'),
          ),
          h(
            'div',
            { class: 'progress-row' },
            h('div', { class: 'l' }, h('span', {}, 'Progres'), h('span', {}, `${stats.answered} / ${stats.total}`)),
            h(
              'div',
              { class: 'bar', role: 'progressbar', 'aria-valuenow': stats.percent, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Progres keseluruhan' },
              fill,
            ),
          ),
        ),
        h(
          'div',
          { class: 'actions' },
          primary,
          resume ? h('div', { class: 'two' }, h('button', { class: 'btn', type: 'button', onclick: () => startRun(app, 'all') }, 'Mulai dari awal'), wrong) : wrong,
          counted('bookmarks', stats.bookmarked, icon('bm'), 'Soal bertanda'),
          shuffle,
          h('button', { class: 'btn danger block', type: 'button', 'data-reset': true, onclick: askReset }, icon('trash'), 'Reset progres'),
        ),
      ),
    ),
  );
  void fill.offsetWidth; // lay out at 0 first so the width transitions
  fill.style.width = `${stats.percent}%`;
}
