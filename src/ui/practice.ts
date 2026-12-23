// Placeholder. #11 replaces this with the practice screen; app.progress.run is the run to show.
import type { App } from './app.ts';
import { h } from './dom.ts';
import { showHome } from './home.ts';
import { showScreen } from './screen.ts';

export function showPractice(app: App): void {
  showScreen(
    h(
      'section',
      { 'aria-labelledby': 'p-h' },
      h('h1', { id: 'p-h', tabindex: '-1', 'data-focus': true }, 'Latihan'),
      h('p', { class: 'muted' }, `Layar latihan belum tersedia. Sesi ini berisi ${app.progress.run?.order.length ?? 0} soal.`),
      h('p', {}, h('button', { class: 'btn', type: 'button', onclick: () => showHome(app) }, 'Kembali ke beranda')),
    ),
  );
}
