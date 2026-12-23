// State shared by the screens after unlock. The decrypted data lives only here, in memory.
import type { BundleData, Progress } from '../data/types.ts';
import { dropStaleRun, loadProgress, resetProgress, saveProgress } from '../progress/store.ts';
import { toast } from './dom.ts';

export interface App {
  data: BundleData;
  progress: Progress;
  /** "Acak urutan soal & opsi": used when a new run is built. */
  shuffle: boolean;
}

const NOT_SAVED = 'Progres tidak bisa disimpan di browser ini.';

/** Every progress change goes through here. Blocked or full storage keeps the change in memory. */
export function save(app: App, progress: Progress): void {
  app.progress = progress;
  try {
    saveProgress(progress);
  } catch {
    toast(NOT_SAVED);
  }
}

export function reset(app: App): void {
  try {
    app.progress = resetProgress();
    toast('Progres direset');
  } catch {
    app.progress = { v: 1, answers: {}, bookmarks: [], run: null };
    toast(NOT_SAVED);
  }
}

export function startApp(data: BundleData): App {
  const app: App = { data, progress: loadProgress(), shuffle: false };
  save(app, dropStaleRun(app.progress, data.questions));
  return app;
}
