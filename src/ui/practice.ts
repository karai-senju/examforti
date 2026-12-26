// Practice screen (docs/design.md §3): question, check, feedback. Thin over engine + store.
import type { Letter, Question } from '../data/types.ts';
import { answer, isCorrect, move, shownOptions, toLabels, toggleBookmark } from '../engine/practice.ts';
import { save, type App } from './app.ts';
import { h, icon, reducedMotion, toast } from './dom.ts';
import { openDialog } from './dialog.ts';
import { openGrid } from './grid.ts';
import { showHome } from './home.ts';
import { showScreen } from './screen.ts';
import { showSummary } from './summary.ts';

export function optionMark(q: Question, selected: Letter[], letter: Letter): 'right' | 'wrong' | 'missed' | null {
  const key = q.answer.includes(letter);
  if (selected.includes(letter)) return key ? 'right' : 'wrong';
  return key ? 'missed' : null;
}

/** The selection after an input changed. A multi question ignores picks beyond its count. */
export function pickOption(selected: Letter[], letter: Letter, on: boolean, pick: number): Letter[] {
  if (pick === 1) return [letter];
  if (!on) return selected.filter((l) => l !== letter);
  return selected.length < pick ? [...selected, letter] : selected;
}

/** Who our answer key differs from (ExamTopics, the top vote, both), or null. */
export function disagreement(q: Question): string | null {
  const top = q.votes?.[0];
  const names = [!isCorrect(q, q.examtopics) && 'ExamTopics', top && !isCorrect(q, top.answer) && 'vote komunitas'];
  return names.filter(Boolean).join(' dan ') || null;
}

/** What a key does on the practice screen: an option's shown position (A = 0), a button, or nothing. */
export function shortcut(
  e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>,
  focus: 'page' | 'option' | 'control',
): number | 'act' | 'prev' | 'next' | null {
  if (focus === 'control' || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'Enter') return 'act';
  // On a radio or checkbox the arrows stay native.
  if (e.key === 'ArrowLeft') return focus === 'page' ? 'prev' : null;
  if (e.key === 'ArrowRight') return focus === 'page' ? 'next' : null;
  const at = 'abcdef'.indexOf(e.key.toLowerCase());
  return e.key.length === 1 && at >= 0 ? at : null;
}

const MARKS = {
  right: ['check', 'benar'],
  wrong: ['x', 'pilihanmu, salah'],
  missed: ['check', 'jawaban benar yang terlewat'],
} as const;

export function showPractice(app: App): void {
  const run = app.progress.run;
  if (!run) return showHome(app);
  if (!run.order.length) return showEmpty(app);
  if (run.position >= run.order.length) return showSummary(app);

  const questions = new Map(app.data.questions.map((q) => [q.number, q]));
  // Always read the run from app.progress: save() replaces it.
  const current = () => questions.get(app.progress.run!.order[app.progress.run!.position])!;
  /** Ticked but not yet checked. */
  let selected: Letter[] = [];

  const position = h('span');
  const percent = h('span');
  const fill = h('i');
  const bar = h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Progres latihan' }, fill);
  const number = h('h1', { class: 'qno', tabindex: '-1', 'data-focus': true });
  const stem = h('p', { class: 'stem', id: 'stem' });
  const exhibits = h('div');
  const hint = h('p', { class: 'hint' });
  const options = h('fieldset', { 'aria-labelledby': 'stem' });
  // Stays in the page between questions, so what is put into it gets announced.
  const feedback = h('div', { 'aria-live': 'polite' });
  const panel = h('div', { class: 'feedback' }, feedback);
  const wrap = h('div', {}, number, stem, exhibits, hint, options, panel);

  const iconButton = (label: string, name: Parameters<typeof icon>[0], onclick: () => void) =>
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, onclick }, icon(name));
  const prev = iconButton('Soal sebelumnya', 'left', () => go(-1));
  const next = iconButton('Soal berikutnya (boleh dilewati)', 'right', () => go(1));
  const bookmark = iconButton('Tandai soal', 'bm', () => {
    save(app, toggleBookmark(app.progress, current().number));
    sync();
  });
  bookmark.classList.add('bm');
  // detail > 1: the second click of a double click must not move on from the answer just checked.
  const act = h('button', { class: 'btn primary', type: 'button', onclick: (e: MouseEvent) => e.detail > 1 || (checked() ? go(1) : check()),
    // A held Enter repeats the click: don't run past the feedback.
    onkeydown: (e: KeyboardEvent) => e.repeat && e.preventDefault() });
  let reveal: ReturnType<typeof setTimeout> | undefined;

  const checked = (): Letter[] | undefined => app.progress.run!.selected[current().number];

  function sync(): void {
    const q = current();
    const { order, position: at } = app.progress.run!;
    const done = !!checked();
    const last = at === order.length - 1;
    const marked = app.progress.bookmarks.includes(q.number);
    const pct = Math.round((100 * (at + 1)) / order.length);
    for (const input of options.querySelectorAll('input')) {
      input.checked = (checked() ?? selected).includes(input.value as Letter);
      input.disabled = done;
    }
    act.textContent = done ? (last ? 'Selesai' : 'Berikutnya') : 'Periksa';
    act.disabled = !done && selected.length !== q.pick;
    prev.disabled = at === 0;
    next.setAttribute('aria-label', last ? 'Selesaikan latihan' : 'Soal berikutnya (boleh dilewati)');
    bookmark.setAttribute('aria-pressed', String(marked));
    bookmark.setAttribute('aria-label', marked ? 'Hapus tanda soal' : 'Tandai soal');
    position.textContent = `Soal ${at + 1} dari ${order.length}`;
    percent.textContent = `${pct}%`;
    bar.setAttribute('aria-valuenow', String(pct));
    fill.style.width = `${pct}%`;
  }

  /** Colours the options and fills the feedback panel for the checked selection. */
  function grade(picked: Letter[]): void {
    const q = current();
    const run = app.progress.run!;
    options.classList.add('locked');
    for (const label of options.querySelectorAll('label')) {
      const mark = optionMark(q, picked, label.querySelector('input')!.value as Letter);
      if (!mark) continue;
      const [name, text] = MARKS[mark];
      label.classList.add(mark);
      label.querySelector('.m')!.append(icon(name));
      label.querySelector('.x')!.append(h('span', { class: 'sr' }, ` (${text})`));
    }

    const ok = isCorrect(q, picked);
    const labels = (letters: Letter[]) => toLabels(q, run, letters).join(', ');
    const row = (name: string, value: string) => h('div', { class: 'row' }, h('span', {}, name), h('b', {}, value));
    const differs = disagreement(q);
    feedback.replaceChildren(
      h(
        'div',
        { class: 'fb-in' },
        h('div', { class: `verdict ${ok ? 'ok' : 'bad'}` }, icon(ok ? 'check' : 'x'), h('span', {}, ok ? 'Benar!' : 'Kurang tepat')),
        h('p', { class: 'ex' }, h('b', {}, 'Penjelasan. '), q.explanation),
        h(
          'div',
          { class: 'cmp' },
          row('Kunci jawaban kami', labels(q.answer)),
          row('Jawaban ExamTopics', labels(q.examtopics)),
          q.votes && row('Vote komunitas', q.votes.map((v) => `${labels(v.answer)} ${v.percent}%`).join(' · ')),
          q.votes && h('div', { class: 'vote', 'aria-hidden': 'true' }, ...q.votes.map((v) => h('i', { style: `width:${v.percent}%` }))),
          differs && h('div', { class: 'diff' }, icon('alert'), h('span', {}, `Kunci kami berbeda dari ${differs} — lihat penjelasan`)),
        ),
      ),
    );
    void panel.offsetWidth; // lay out closed first so it transitions open
    panel.classList.add('show');
  }

  function check(): void {
    save(app, answer(app.progress, current(), selected));
    grade(selected);
    sync();
    reveal = setTimeout(() => panel.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' }), 420);
  }

  function exhibit(name: string, at: number): HTMLElement {
    const title = `Exhibit ${at + 1}`;
    const image = () => h('img', { src: app.data.exhibits[name], alt: title });
    const zoom = (e: Event) => {
      (e.currentTarget as HTMLElement).focus(); // Safari doesn't focus a clicked button; the dialog returns focus here
      openDialog(title, h('div', { class: 'zoomwrap', tabindex: '0', role: 'group', 'aria-label': 'Gambar exhibit, bisa digulir' }, image()));
    };
    return h(
      'button',
      { class: 'exhibit', type: 'button', 'aria-label': `Perbesar ${title}`, onclick: zoom,
        // Held Enter on the dialog's ✕ lands back here: don't reopen.
        onkeydown: (e: KeyboardEvent) => e.repeat && e.preventDefault() },
      image(),
      h('span', { class: 'z' }, icon('zoom'), 'Ketuk untuk memperbesar'),
    );
  }

  function render(direction?: 'next' | 'prev'): void {
    clearTimeout(reveal);
    const q = current();
    selected = [];
    number.textContent = `Soal #${q.number}`;
    stem.textContent = q.stem;
    exhibits.replaceChildren(...q.exhibits.map(exhibit));
    hint.hidden = q.pick === 1;
    hint.replaceChildren(icon('alert'), h('span', {}, `Pilih tepat ${q.pick} jawaban`));
    options.className = 'opts';
    options.replaceChildren(
      ...shownOptions(q, app.progress.run!).map((option) => {
        const input = h('input', {
          type: q.pick === 1 ? 'radio' : 'checkbox',
          name: 'answer',
          value: option.letter,
          onchange: () => {
            selected = pickOption(selected, option.letter, input.checked, q.pick);
            sync();
          },
        });
        return h(
          'label',
          { class: 'opt' },
          input,
          h('span', { class: 'k' }, option.label),
          h('span', { class: 'x' }, option.text),
          h('span', { class: 'm', 'aria-hidden': 'true' }),
        );
      }),
    );
    panel.classList.remove('show');
    feedback.replaceChildren();
    wrap.className = '';
    if (direction) {
      void wrap.offsetWidth; // restart the slide
      wrap.className = `qwrap ${direction}`;
    }
    const picked = checked();
    if (picked) grade(picked);
    sync();
  }

  function go(step: number): void {
    save(app, { ...app.progress, run: move(app.progress.run!, app.progress.run!.position + step) });
    if (app.progress.run!.position >= app.progress.run!.order.length) return showSummary(app);
    render(step > 0 ? 'next' : 'prev');
    scrollTo(0, 0);
    // Off the button just used, so A–F and Enter act on the new question instead of skipping it.
    number.focus({ preventScroll: true });
  }

  function jump(n: number): void {
    const { order, position: at } = app.progress.run!;
    const to = order.indexOf(n);
    if (to < 0) return toast('Soal ini tidak ada di sesi ini');
    if (to !== at) return go(to - at);
    number.focus({ preventScroll: true }); // already here: keep what is ticked
  }

  // screen.ts has no leave hook: the listener drops itself once this screen is gone.
  function onKey(e: KeyboardEvent): void {
    if (!section.isConnected) return document.removeEventListener('keydown', onKey);
    if (document.querySelector('dialog[open]')) return;
    const target = e.target as Element;
    // tabindex="-1" (the focused "Soal #N") is not a control.
    const focus = options.contains(target) ? 'option' : target.closest('button,a,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])') ? 'control' : 'page';
    const action = shortcut(e, focus);
    if (action === null) return;
    e.preventDefault();
    if (e.repeat) return; // a held Enter must not run past the feedback
    if (typeof action === 'number') options.querySelectorAll('input')[action]?.click();
    else ({ act, prev, next })[action].click(); // a disabled button ignores it
  }

  const grid = iconButton('Buka daftar soal', 'grid', () => {
    grid.focus(); // Safari doesn't focus a clicked button; the dialog returns focus here
    openGrid(app.data.questions, app.progress, current().number, jump);
  });

  const section = h(
    'section',
    { 'aria-label': 'Latihan' },
    h(
      'div',
      { class: 'top' },
      iconButton('Kembali ke beranda', 'home', () => showHome(app)),
      h('div', { class: 'grow' }, h('div', { class: 'meta' }, position, percent), bar),
      grid,
    ),
    wrap,
    h('div', { class: 'nav' }, prev, h('div', {}, bookmark, act), next),
    h(
      'p',
      { class: 'keys' },
      h('kbd', {}, 'A'), '–', h('kbd', {}, 'F'), ' pilih · ', h('kbd', {}, 'Enter'), ' periksa/lanjut · ',
      h('kbd', {}, '←'), ' ', h('kbd', {}, '→'), ' pindah soal (boleh dilewati)',
    ),
  );
  showScreen(section);
  document.addEventListener('keydown', onKey);
  render();
  number.focus({ preventScroll: true }); // showScreen ran before the number had text
}

/** A run over an empty selection (engine: order []). */
function showEmpty(app: App): void {
  showScreen(
    h(
      'section',
      { 'aria-labelledby': 'p-h' },
      h('h1', { id: 'p-h', tabindex: '-1', 'data-focus': true }, 'Latihan'),
      h('p', { class: 'muted' }, 'Tidak ada soal di sesi ini.'),
      h('p', {}, h('button', { class: 'btn', type: 'button', onclick: () => showHome(app) }, 'Kembali ke beranda')),
    ),
  );
}
