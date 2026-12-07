/**
 * Facons de noter une serie : charge et repetitions, duree, ou tapis.
 *
 * Le mode appartient a l'exercice (cf. `TrackingMode`). Ce qui s'AFFICHE d'une
 * serie passee, en revanche, se decide sur ce qu'elle contient : un exercice
 * passe de « reps » a « duree » garde des seances anciennes chiffrees en
 * repetitions, et elles doivent continuer de se lire comme telles, pas comme
 * des durees vides.
 */

import type { Exercise, RoutineSet, TrackingMode, WorkoutSet } from '@/types/domain';
import { formatWeight } from './metrics';

export const TRACKING_MODES: TrackingMode[] = ['reps', 'duree', 'tapis'];

export const TRACKING_LABEL: Record<TrackingMode, string> = {
  reps: 'Charge × reps',
  duree: 'Durée',
  tapis: 'Tapis',
};

export const TRACKING_HINT: Record<TrackingMode, string> = {
  reps: 'Kilos et répétitions à chaque série.',
  duree: 'Une durée à chaque série : gainage, chaise, vélo, rameur…',
  tapis: 'Durée, vitesse et inclinaison : marche inclinée, course.',
};

/** Mode d'un exercice. Absent = charge et repetitions, comme avant le choix. */
export function trackingOf(exercise: Pick<Exercise, 'tracking'> | null | undefined): TrackingMode {
  return exercise?.tracking ?? 'reps';
}

/** Vrai pour les modes ou la duree remplace les repetitions. */
export function isTimed(mode: TrackingMode): boolean {
  return mode !== 'reps';
}

/* -------------------------------------------------------------------------- */
/* Durees                                                                     */

/**
 * Duree lisible : « 0:45 », « 12:30 », « 1:05:00 » au-dela de l'heure.
 * Les secondes restent toujours : « 1:30 » de gainage n'est pas « 1:00 ».
 */
export function formatSetDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/**
 * Saisie d'une duree « facon micro-ondes » : les chiffres tapes remplissent
 * le cadran par la droite. 4, 5 donne 0:45 ; 1, 3, 0 donne 1:30 ; 3, 0, 0, 0
 * donne 30:00.
 *
 * Le pave numerique d'un telephone n'a pas de « : », et deux champs minutes et
 * secondes prenaient deux fois la place dans une ligne deja serree. Le cadran
 * s'affiche a chaque frappe : on voit tout de suite ce qu'on est en train
 * d'ecrire, et « 90 » se lit 0:90, soit 90 secondes, remis en 1:30 en sortant.
 */
export const MAX_DURATION_DIGITS = 6;

/** Ne garde que les chiffres utiles d'une frappe : pas de zero de tete. */
export function durationDigits(raw: string): string {
  return raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DURATION_DIGITS);
}

/** Secondes representees par des chiffres de cadran. Vide = null. */
export function digitsToSeconds(digits: string): number | null {
  if (digits === '') return null;
  const seconds = Number(digits.slice(-2));
  const minutes = digits.length > 2 ? Number(digits.slice(0, -2)) : 0;
  return minutes * 60 + seconds;
}

/** Cadran affiche pendant la frappe : « 0:04 », « 0:45 », « 4:50 ». */
export function formatDigits(digits: string): string {
  if (digits === '') return '';
  const padded = digits.padStart(3, '0');
  return `${Number(padded.slice(0, -2))}:${padded.slice(-2)}`;
}

/** Chiffres de cadran d'une duree enregistree, pour reprendre la saisie. */
export function secondsToDigits(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || seconds <= 0) return '';
  const s = Math.round(seconds);
  return durationDigits(`${Math.floor(s / 60)}${String(s % 60).padStart(2, '0')}`);
}

/* -------------------------------------------------------------------------- */
/* Lecture d'une serie                                                        */

type Measured = Pick<WorkoutSet, 'weightKg' | 'reps' | 'durationSec' | 'speedKmh' | 'inclinePct'>;

/** Vrai si la serie porte une duree : elle se lit alors au chrono. */
export function hasDuration(set: Pick<WorkoutSet, 'durationSec'>): boolean {
  return (set.durationSec ?? 0) > 0;
}

/**
 * Vitesse et inclinaison, « 5,5 km/h · 12 % ». Vide quand rien n'est note.
 * `compact` retire « km/h » (« 5,5 · 12 % ») la ou l'entete de colonne le dit.
 */
export function cardioDetail(
  set: Pick<WorkoutSet, 'speedKmh' | 'inclinePct'>,
  compact = false,
): string {
  const parts: string[] = [];
  if (set.speedKmh !== null && set.speedKmh !== undefined) {
    parts.push(compact ? formatWeight(set.speedKmh) : `${formatWeight(set.speedKmh)} km/h`);
  }
  if (set.inclinePct !== null && set.inclinePct !== undefined) {
    parts.push(`${formatWeight(set.inclinePct)} %`);
  }
  return parts.join(' · ');
}

/**
 * Une serie en une ligne : « 80 kg × 8 », « 1:30 », « 30:00 · 5,5 km/h · 12 % ».
 *
 * `compact` retire « kg » et les espaces autour du ×, pour les listes ou les
 * series s'enchainent (« 80 × 8 · 80 × 7 »).
 */
export function setSummary(set: Measured, compact = false): string {
  if (hasDuration(set)) {
    const parts = [formatSetDuration(set.durationSec ?? 0)];
    const detail = cardioDetail(set);
    if (detail) parts.push(detail);
    // Une charge sur une serie chronometree (gainage leste) se lit aussi.
    if ((set.weightKg ?? 0) > 0) parts.push(`${formatWeight(set.weightKg ?? 0)} kg`);
    return parts.join(' · ');
  }
  const weight = formatWeight(set.weightKg ?? 0);
  return compact ? `${weight} × ${set.reps ?? 0}` : `${weight} kg × ${set.reps ?? 0}`;
}

/* -------------------------------------------------------------------------- */
/* Recopie des champs chronometres                                            */

/**
 * Champs chronometres d'une serie, seulement ceux qui sont renseignes.
 *
 * On ne recopie jamais un `null` : les series en charge et repetitions restent
 * ainsi exactement de la forme qu'elles avaient, sans trois cles vides de plus
 * dans chaque enregistrement.
 */
export function timedFields(
  set: Pick<WorkoutSet, 'durationSec' | 'speedKmh' | 'inclinePct'> | null | undefined,
): Pick<WorkoutSet, 'durationSec' | 'speedKmh' | 'inclinePct'> {
  if (!set) return {};
  return {
    ...(set.durationSec != null && { durationSec: set.durationSec }),
    ...(set.speedKmh != null && { speedKmh: set.speedKmh }),
    ...(set.inclinePct != null && { inclinePct: set.inclinePct }),
  };
}

/** Meme chose cote routine : les cibles chronometrees renseignees. */
export function timedTargets(
  set: Pick<RoutineSet, 'targetDurationSec' | 'targetSpeedKmh' | 'targetInclinePct'> | null | undefined,
): Pick<RoutineSet, 'targetDurationSec' | 'targetSpeedKmh' | 'targetInclinePct'> {
  if (!set) return {};
  return {
    ...(set.targetDurationSec != null && { targetDurationSec: set.targetDurationSec }),
    ...(set.targetSpeedKmh != null && { targetSpeedKmh: set.targetSpeedKmh }),
    ...(set.targetInclinePct != null && { targetInclinePct: set.targetInclinePct }),
  };
}

/** Une cible de routine devient une serie a faire. */
export function timedFieldsFromTargets(
  set: Pick<RoutineSet, 'targetDurationSec' | 'targetSpeedKmh' | 'targetInclinePct'>,
): Pick<WorkoutSet, 'durationSec' | 'speedKmh' | 'inclinePct'> {
  return timedFields({
    durationSec: set.targetDurationSec,
    speedKmh: set.targetSpeedKmh,
    inclinePct: set.targetInclinePct,
  });
}

/** Une serie faite devient une cible de routine. */
export function timedTargetsFromSet(
  set: Pick<WorkoutSet, 'durationSec' | 'speedKmh' | 'inclinePct'>,
): Pick<RoutineSet, 'targetDurationSec' | 'targetSpeedKmh' | 'targetInclinePct'> {
  return timedTargets({
    targetDurationSec: set.durationSec,
    targetSpeedKmh: set.speedKmh,
    targetInclinePct: set.inclinePct,
  });
}

/** Resume d'une cible de routine : « 1:00 », « 30:00 · 5,5 km/h · 12 % ». */
export function targetSummary(set: RoutineSet): string | null {
  if ((set.targetDurationSec ?? 0) <= 0) return null;
  return setSummary({
    weightKg: null,
    reps: null,
    durationSec: set.targetDurationSec,
    speedKmh: set.targetSpeedKmh,
    inclinePct: set.targetInclinePct,
  });
}
