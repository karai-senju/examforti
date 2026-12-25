// Unlock screen (docs/design.md §1, docs/api.md §5).
import { WrongPasswordError, decryptBundle } from '../bundle/crypto.ts';
import type { BundleData } from '../data/types.ts';
import { h, icon } from './dom.ts';
import { showScreen } from './screen.ts';

const WRONG = 'Kata sandi salah. Coba lagi.';
const FAILED = 'Data soal gagal dimuat. Muat ulang halaman.';

export const unlockMessage = (error: unknown): string => (error instanceof WrongPasswordError ? WRONG : FAILED);

/** Relative URL, so it works under /examforti/. */
export async function fetchBundle(fetcher: (url: string) => Promise<Response> = fetch): Promise<Uint8Array> {
  const response = await fetcher('./bundle.bin');
  if (!response.ok) throw new Error(`bundle.bin: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

export function showUnlock(bundle: Promise<Uint8Array>, onUnlock: (data: BundleData) => void): void {
  const input = h('input', {
    id: 'pw',
    type: 'password',
    placeholder: 'Masukkan kata sandi',
    'aria-describedby': 'pw-err',
    'data-focus': true,
    oninput: () => clearError(),
  });
  const error = h('div', { class: 'err', id: 'pw-err', role: 'alert' });
  const label = h('span', {}, 'Buka kunci');
  const submit = h('button', { class: 'btn primary block', type: 'submit' }, icon('lock'), label);
  const reload = h(
    'button',
    { class: 'btn primary block', type: 'button', hidden: true, onclick: () => location.reload() },
    icon('redo'),
    'Muat ulang halaman',
  );

  const clearError = () => {
    input.removeAttribute('aria-invalid');
    error.replaceChildren();
  };
  const setBusy = (busy: boolean) => {
    submit.disabled = input.disabled = busy;
    submit.classList.toggle('busy', busy);
    submit.setAttribute('aria-busy', String(busy));
    submit.firstElementChild!.replaceWith(icon(busy ? 'redo' : 'lock'));
    label.textContent = busy ? 'Membuka…' : 'Buka kunci';
  };
  const fail = (cause: unknown) => {
    const message = unlockMessage(cause);
    error.replaceChildren(icon('alert'), h('span', {}, message));
    if (message === FAILED) {
      // Retyping the password cannot help: the only way on is to reload.
      input.disabled = submit.hidden = true;
      reload.hidden = false;
      reload.focus();
      return;
    }
    input.setAttribute('aria-invalid', 'true');
    form.classList.remove('shake');
    void form.offsetWidth; // restart the animation
    form.classList.add('shake');
    input.focus();
    input.select();
  };

  const form = h(
    'form',
    {
      class: 'unlock stagger',
      autocomplete: 'off',
      onsubmit: async (e: Event) => {
        e.preventDefault();
        if (submit.disabled || submit.hidden) return;
        clearError();
        setBusy(true);
        let data: BundleData;
        try {
          data = await decryptBundle(await bundle, input.value);
        } catch (cause) {
          setBusy(false);
          fail(cause);
          return;
        }
        onUnlock(data);
      },
    },
    h('div', { class: 'logo' }, icon('cap')),
    h('div', {}, h('h1', { id: 'u-h' }, 'examforti'), h('p', { class: 'muted' }, 'Latihan soal NSE4_FGT_AD-7.6')),
    h('div', { class: 'field' }, h('label', { for: 'pw' }, 'Kata sandi'), input, error),
    submit,
    reload,
    h('p', { class: 'muted small' }, 'Soal terenkripsi dan hanya dibuka di browser ini.'),
  );

  showScreen(h('section', { 'aria-labelledby': 'u-h' }, form));
  bundle.catch(fail); // offline or 404: say so before anyone types
}
