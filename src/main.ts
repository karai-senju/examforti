// Boots the UI: fetch bundle → unlock screen → home.
import { startApp } from './ui/app.ts';
import { showHome } from './ui/home.ts';
import { fetchBundle, showUnlock } from './ui/unlock.ts';
import './ui/style.css';

showUnlock(fetchBundle(), (data) => showHome(startApp(data)));
