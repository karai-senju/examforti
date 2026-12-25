/**
 * Shows one screen in #app; the .screen class plays the enter transition.
 * Focus moves to the screen's [data-focus] element, if it has one.
 */
export function showScreen(screen: HTMLElement): void {
  screen.classList.add('screen');
  document.querySelector('#app')!.replaceChildren(screen);
  scrollTo(0, 0);
  screen.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
}
