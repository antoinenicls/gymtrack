/**
 * Exercices chronometres : saisie d'une duree, lecture d'une serie, et ce que
 * la fin de seance, les compteurs et le report sur la routine en font.
 */

import { describe, expect, it } from 'vitest';
import {
  digitsToSeconds,
  durationDigits,
  formatDigits,
  formatSetDuration,
  secondsToDigits,
  setSummary,
  targetSummary,
  timedFields,
  timedFieldsFromTargets,
  trackingOf,
} from './tracking';
import {
  entryDurationSec,
  entryVolume,
  entryWorkingSetCount,
  loggedSets,
  performedSets,
  workingSets,
} from './metrics';
import { previousFill } from './previousFill';
import { buildRoutineFromWorkout, diffRoutineFromWorkout } from './routineSync';
import { buildHistoryCsv, summarizeWorkout } from './exports';
import { makeEntry, makeSet, makeWorkout } from './testFactories';
import type { Exercise, Routine } from '@/types/domain';

/** Serie de gainage ou de tapis : ni charge ni repetitions. */
const timedSet = (durationSec: number | null, extra: Record<string, unknown> = {}) =>
  makeSet({ weightKg: null, reps: null, rpe: null, durationSec, ...extra });

describe('saisie d’une duree au cadran', () => {
  it('remplit le cadran par la droite', () => {
    expect(formatDigits('4')).toBe('0:04');
    expect(formatDigits('45')).toBe('0:45');
    expect(formatDigits('130')).toBe('1:30');
    expect(formatDigits('3000')).toBe('30:00');
    expect(formatDigits('')).toBe('');
  });

  it('convertit les chiffres en secondes', () => {
    expect(digitsToSeconds('45')).toBe(45);
    expect(digitsToSeconds('130')).toBe(90);
    expect(digitsToSeconds('3000')).toBe(1800);
    // « 90 » se lit 90 secondes, remis en 1:30 en sortant du champ.
    expect(digitsToSeconds('90')).toBe(90);
    expect(formatSetDuration(90)).toBe('1:30');
    expect(digitsToSeconds('')).toBeNull();
  });

  it('ignore le deux-points et les zeros de tete qu’affiche le cadran', () => {
    // Le champ affiche « 0:01 » ; taper 2 derriere donne « 0:012 ».
    expect(durationDigits('0:012')).toBe('12');
    expect(durationDigits('0:120')).toBe('120');
    // Effacement : « 0:1 » redevient 1 seconde.
    expect(durationDigits('0:1')).toBe('1');
    expect(durationDigits('abc')).toBe('');
  });

  it('reprend une duree enregistree la ou on l’avait laissee', () => {
    expect(secondsToDigits(90)).toBe('130');
    expect(secondsToDigits(1800)).toBe('3000');
    expect(secondsToDigits(null)).toBe('');
    expect(digitsToSeconds(secondsToDigits(3725))).toBe(3725);
  });

  it('affiche les heures au-dela de soixante minutes', () => {
    expect(formatSetDuration(45)).toBe('0:45');
    expect(formatSetDuration(3725)).toBe('1:02:05');
  });
});

describe('lecture d’une serie', () => {
  it('lit une serie en charge comme avant', () => {
    expect(setSummary(makeSet({ weightKg: 82.5, reps: 8 }))).toBe('82,5 kg × 8');
    expect(setSummary(makeSet({ weightKg: 82.5, reps: 8 }), true)).toBe('82,5 × 8');
  });

  it('lit une duree, avec vitesse et pente sur le tapis', () => {
    expect(setSummary(timedSet(60))).toBe('1:00');
    expect(setSummary(timedSet(1800, { speedKmh: 5.5, inclinePct: 12 }))).toBe(
      '30:00 · 5,5 km/h · 12 %',
    );
  });

  it('se decide sur le contenu de la serie, pas sur le mode de l’exercice', () => {
    // Une seance d'avant le passage en duree reste lisible en repetitions.
    expect(setSummary(makeSet({ weightKg: 0, reps: 60 }))).toBe('0 kg × 60');
  });

  it('retombe sur charge et repetitions sans mode', () => {
    expect(trackingOf(undefined)).toBe('reps');
    expect(trackingOf({} as Exercise)).toBe('reps');
    expect(trackingOf({ tracking: 'tapis' } as Exercise)).toBe('tapis');
  });
});

describe('une serie chronometree compte comme faite', () => {
  const entry = makeEntry({
    sets: [
      timedSet(60),
      timedSet(45),
      // Validee sans duree : rien n'a ete note, elle est ecartee comme une
      // serie de travail sans repetitions.
      timedSet(null),
      timedSet(30, { done: false }),
    ],
  });

  it('survit a la fin de seance', () => {
    expect(performedSets(entry)).toHaveLength(2);
  });

  it('compte dans les series, jamais dans le tonnage ni les records', () => {
    expect(loggedSets(entry)).toHaveLength(2);
    expect(entryWorkingSetCount(entry)).toBe(2);
    expect(workingSets(entry)).toHaveLength(0);
    expect(entryVolume(entry)).toBe(0);
    expect(entryDurationSec(entry)).toBe(105);
  });

  it('ne change rien aux series en charge', () => {
    const lifting = makeEntry({ sets: [makeSet(), makeSet({ reps: 0 })] });
    expect(loggedSets(lifting)).toEqual(workingSets(lifting));
    expect(entryWorkingSetCount(lifting)).toBe(1);
  });
});

describe('recopie des champs chronometres', () => {
  it('ne recopie que ce qui est renseigne', () => {
    expect(timedFields(makeSet())).toEqual({});
    expect(timedFields(timedSet(60, { speedKmh: null, inclinePct: 8 }))).toEqual({
      durationSec: 60,
      inclinePct: 8,
    });
  });

  it('reprend la duree, la vitesse et la pente de la fois d’avant', () => {
    expect(previousFill(timedSet(1800, { speedKmh: 5.5, inclinePct: 12 }))).toEqual({
      durationSec: 1800,
      speedKmh: 5.5,
      inclinePct: 12,
    });
  });

  it('transforme une cible de routine en serie a faire', () => {
    expect(
      timedFieldsFromTargets({ targetDurationSec: 600, targetSpeedKmh: 6, targetInclinePct: null }),
    ).toEqual({ durationSec: 600, speedKmh: 6 });
  });

  it('resume une cible de routine', () => {
    expect(
      targetSummary({
        id: 's',
        type: 'normale',
        targetWeightKg: null,
        targetReps: null,
        targetRpe: null,
        targetDurationSec: 1800,
        targetSpeedKmh: 5.5,
        targetInclinePct: 12,
      }),
    ).toBe('30:00 · 5,5 km/h · 12 %');
  });
});

describe('report sur la routine', () => {
  const workout = makeWorkout({
    entries: [
      makeEntry({
        exerciseId: 'tapis',
        sets: [timedSet(1800, { speedKmh: 5.5, inclinePct: 12 })],
      }),
    ],
  });

  it('enregistre une seance improvisee avec ses durees', () => {
    const routine = buildRoutineFromWorkout(workout, 'Cardio', () => 'id');
    expect(routine.items).toHaveLength(1);
    expect(routine.items[0]?.sets[0]).toMatchObject({
      targetDurationSec: 1800,
      targetSpeedKmh: 5.5,
      targetInclinePct: 12,
    });
  });

  it('propose de mettre a jour une duree changee', () => {
    const routine: Routine = {
      id: 'r',
      name: 'Cardio',
      folderId: null,
      createdAt: 0,
      updatedAt: 0,
      lastPerformedAt: null,
      items: [
        {
          id: 'i',
          exerciseId: 'tapis',
          sets: [
            {
              id: 's',
              type: 'normale',
              targetWeightKg: null,
              targetReps: null,
              targetRpe: null,
              targetDurationSec: 1500,
              targetSpeedKmh: 5.5,
              targetInclinePct: 12,
            },
          ],
          restSec: 60,
          supersetGroup: null,
          notes: '',
          order: 0,
        },
      ],
    };
    const diff = diffRoutineFromWorkout(routine, workout, () => 'Marche inclinée');
    expect(diff.changed).toBe(true);
    expect(diff.updated.items[0]?.sets[0]?.targetDurationSec).toBe(1800);
  });
});

describe('exports', () => {
  const exercises = new Map<string, Exercise>([
    [
      'tapis',
      {
        id: 'tapis',
        name: 'Marche inclinée',
        muscleGroup: 'cardio',
        equipment: 'machine',
        defaultRestSec: 60,
        isCustom: false,
        tracking: 'tapis',
        createdAt: 0,
      },
    ],
  ]);
  const workout = makeWorkout({
    entries: [
      makeEntry({
        exerciseId: 'tapis',
        sets: [timedSet(1800, { speedKmh: 5.5, inclinePct: 12 })],
      }),
    ],
  });

  it('resume un exercice chronometre par sa duree', () => {
    const [line] = summarizeWorkout(workout, exercises);
    expect(line?.durationSec).toBe(1800);
    expect(line?.topSet).toBe('30:00 · 5,5 km/h · 12 %');
    expect(line?.volumeKg).toBe(0);
  });

  it('ajoute duree, vitesse et pente en fin de ligne du CSV', () => {
    const [header, row] = buildHistoryCsv([workout], exercises).replace('﻿', '').split('\r\n');
    expect(header?.split(';').slice(-3)).toEqual(['duree_s', 'vitesse_kmh', 'inclinaison_pct']);
    expect(row?.split(';').slice(-3)).toEqual(['1800', '5,5', '12']);
  });
});
