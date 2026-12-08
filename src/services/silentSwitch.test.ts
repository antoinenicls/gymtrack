/**
 * Bouton silence de l'iPhone : quand GymTrack se declare comme lecteur.
 *
 * Se declarer lecteur met en pause la musique des autres apps. Le test
 * verrouille donc les deux sens : la session passe en « playback » quand il le
 * faut, et revient a « auto » des que ce n'est plus le cas, hors seance comme
 * reglage eteint.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSilentBypass, silentBypassWanted } from './feedback';

const defaults = { soundEnabled: true };

describe('quand passer outre le bouton silence', () => {
  it('jamais avec les reglages par defaut', () => {
    // Absent = eteint : la musique d'un utilisateur existant ne se coupe pas
    // du jour au lendemain.
    expect(silentBypassWanted(true, defaults)).toBe(false);
  });

  it('seulement pendant une seance, son actif, reglage allume', () => {
    expect(silentBypassWanted(true, { ...defaults, ignoreSilentSwitch: true })).toBe(true);
    expect(silentBypassWanted(false, { ...defaults, ignoreSilentSwitch: true })).toBe(false);
    expect(silentBypassWanted(true, { soundEnabled: false, ignoreSilentSwitch: true })).toBe(false);
  });
});

describe('session audio de Safari', () => {
  const session = { type: 'auto' };

  beforeEach(() => {
    session.type = 'auto';
    vi.stubGlobal('navigator', { audioSession: session });
  });

  afterEach(() => {
    setSilentBypass(false);
    vi.unstubAllGlobals();
  });

  it('se declare lecteur, puis rend la main', () => {
    setSilentBypass(true);
    expect(session.type).toBe('playback');
    setSilentBypass(false);
    expect(session.type).toBe('auto');
  });

  it('ne touche a rien tant qu’on ne le demande pas', () => {
    setSilentBypass(false);
    expect(session.type).toBe('auto');
  });
});
