import './styles/app.css';
import './styles/games.css';

import { startRouter, type Route } from './lib/router';
import { unlockSpeech, watchVoices } from './lib/speech';
import { loadClips, loadKept, loadSounds, unlockClips } from './lib/audio';
import { unlockSfx, wakeSfx } from './lib/sfx';
import { watchForUpdates } from './lib/update';
import * as home from './games/home';
import { GAMES } from './games/catalog';

/* The home screen is in the main bundle, so it comes up at once; every game
   is fetched when it is first opened (src/games/catalog.ts). */
const routes: Route[] = [
  { path: 'home', mount: home.mount },
  ...GAMES.map((g) => ({ path: g.path, title: g.name, load: g.load })),
  /* the settings, behind a button held for three seconds on the home screen */
  { path: 'grown-ups', title: 'Grown-ups', load: () => import('./games/grown-ups') },
  /* diagnostics, linked from nowhere — see src/games/voices.ts */
  { path: 'voices', title: 'Voices', load: () => import('./games/voices') },
];

/* iOS keeps speech and audio locked until they are started inside a real
   gesture, so the very first tap anywhere unlocks the device voice and the
   sound effects. */
function unlockOnFirstTap(): void {
  const once = () => {
    unlockSpeech();
    unlockSfx();
    document.removeEventListener('pointerdown', once);
    document.removeEventListener('keydown', once);
  };
  document.addEventListener('pointerdown', once);
  document.addEventListener('keydown', once);
  /* Safari may count a touch as a tap only when the finger lifts, so the
     recordings and the sound effects are woken then too, and on every tap:
     the recordings until one has played, and the sound effects because iOS
     silences them again whenever the iPad sleeps or the app is left and
     reopened. Both are cheap to ask */
  for (const type of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(type, unlockClips);
  document.addEventListener('pointerdown', wakeSfx);
  document.addEventListener('pointerup', wakeSfx);
}

watchVoices();
/* recorded words if this build shipped any; harmless and silent if not */
void loadClips();
void loadSounds();
void loadKept();
unlockOnFirstTap();
watchForUpdates();

const app = document.querySelector<HTMLElement>('main#app');
if (app) startRouter(app, routes);
