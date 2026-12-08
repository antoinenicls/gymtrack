import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { primeAudio, setSilentBypass, silentBypassWanted } from './services/feedback';
import { settingsRepo, subscribeSettings } from './services/repositories';
import { useWorkoutStore } from './features/workout/workoutStore';
import { isIOS } from './lib/platform';
import { initTheme } from './lib/theme';
import './styles/index.css';

/**
 * Hauteur reelle du viewport.
 *
 * 100vh compte la barre d'URL retractile de Safari mobile et deborde donc de
 * l'ecran, ce qui pousse la tab bar sous le pli. On mesure la vraie hauteur et
 * on la republie en variable CSS.
 */
function syncViewportHeight(): void {
  document.documentElement.style.setProperty('--vh', `${window.innerHeight}px`);
}
syncViewportHeight();
window.addEventListener('resize', syncViewportHeight);
window.addEventListener('orientationchange', syncViewportHeight);

primeAudio();
initTheme();

/**
 * Sur iPhone, passer outre le bouton silence met en pause la musique d'une
 * autre app : on ne le demande que pendant une seance, jamais a l'ouverture,
 * et seulement si l'athlete l'a choisi (cf. `Settings.ignoreSilentSwitch`).
 */
if (isIOS) {
  const syncSilent = async (): Promise<void> => {
    const settings = await settingsRepo.get();
    setSilentBypass(silentBypassWanted(useWorkoutStore.getState().workout !== null, settings));
  };
  void syncSilent();
  subscribeSettings(() => void syncSilent());
  // Seulement quand une seance commence ou se termine : le magasin change a
  // chaque chiffre tape, et relire les reglages a chaque frappe ne sert a rien.
  useWorkoutStore.subscribe((state, previous) => {
    if ((state.workout === null) !== (previous.workout === null)) void syncSilent();
  });
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
