// Placeholder. #13 replaces this with the run summary; app.progress.run is the finished run.
import { summarise } from '../engine/practice.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { showHome } from './home.ts';
import { showScreen } from './screen.ts';

export function showSummary(app: App): void {
  const { right, total } = summarise(app.data.questions, app.progress.run!);
  showScreen(
    h(
      'section',
      { 'aria-labelledby': 's-h' },
      h('h1', { id: 's-h', tabindex: '-1', 'data-focus': true }, 'Latihan selesai'),
      h('p', { class: 'muted' }, `Benar ${right} dari ${total} soal.`),
      h('p', {}, h('button', { class: 'btn', type: 'button', onclick: () => showHome(app) }, 'Kembali ke beranda')),
    ),
  );
}
