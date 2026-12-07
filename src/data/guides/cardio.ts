/**
 * Fiches d'execution : cardio.
 *
 * Meme regle que les autres fiches : comment faire, jamais combien. Ni duree,
 * ni vitesse, ni pente imposees : elles appartiennent au programme.
 */

import type { ExerciseGuide } from '@/types/guide';

export const CARDIO_GUIDES: ExerciseGuide[] = [
  {
    key: 'marche-inclinee',
    summary:
      'La marche sur tapis en pente : un effort cardio soutenu, sans les chocs de la course, qui sollicite fortement fessiers et mollets.',
    primaryMuscles: ['Fessiers', 'Mollets'],
    secondaryMuscles: ['Ischio-jambiers', 'Quadriceps'],
    setup: [
      'Monte sur les bords du tapis, démarre à vitesse lente, puis pose les pieds sur la bande.',
      'Augmente la pente progressivement, une fois la marche installée.',
      'Clip de sécurité accroché à tes vêtements s’il y en a un.',
    ],
    execution: [
      'Marche à grands pas naturels, en déroulant le pied du talon vers la pointe.',
      'Buste droit ou très légèrement penché vers l’avant, dans l’axe de la pente.',
      'Les bras balancent librement, sans t’accrocher aux poignées.',
      'Pour finir, redescends la pente puis la vitesse avant de descendre du tapis.',
    ],
    cues: [
      'Si tu dois tenir les poignées pour suivre, la pente ou la vitesse est trop haute.',
      'Le pas reste souple : on pousse le sol derrière soi, on ne le frappe pas.',
      'Note la vitesse et la pente avec la durée : c’est elles qui disent si tu progresses.',
    ],
    mistakes: [
      'S’agripper aux poignées, ce qui retire une grande partie de l’effort.',
      'Se pencher fortement en avant et creuser le bas du dos.',
      'Petits pas sur la pointe des pieds, qui surchargent les mollets.',
    ],
    videoQuery: 'marche inclinée tapis technique',
  },
  {
    key: 'course-sur-tapis',
    summary:
      'La course en intérieur, à vitesse constante et réglable : pratique pour tenir une allure précise et la faire progresser.',
    primaryMuscles: ['Quadriceps', 'Mollets'],
    secondaryMuscles: ['Fessiers', 'Ischio-jambiers'],
    setup: [
      'Démarre en marchant à vitesse lente, puis augmente jusqu’à ton allure de course.',
      'Une légère pente compense l’absence de résistance de l’air.',
      'Clip de sécurité accroché à tes vêtements s’il y en a un.',
    ],
    execution: [
      'Cours au milieu de la bande, ni collé à l’avant ni au bord arrière.',
      'Pose le pied sous le bassin plutôt que loin devant toi.',
      'Bras fléchis, qui balancent d’avant en arrière sans croiser devant le buste.',
      'Pour finir, ralentis jusqu’à la marche avant d’arrêter le tapis.',
    ],
    cues: [
      'Foulée courte et rapide plutôt que longue et lourde.',
      'Regard droit devant, pas sur tes pieds ni sur l’écran sous ton nez.',
      'Épaules relâchées, mains détendues.',
    ],
    mistakes: [
      'Attaquer le sol talon en premier, jambe tendue loin devant.',
      'Courir trop près de l’avant et taper dans le capot.',
      'Descendre du tapis en marche.',
    ],
    videoQuery: 'technique course sur tapis',
  },
  {
    key: 'velo',
    summary:
      'Le cardio le plus doux pour les articulations : aucun impact, et une résistance réglable qui permet de doser l’effort finement.',
    primaryMuscles: ['Quadriceps'],
    secondaryMuscles: ['Fessiers', 'Ischio-jambiers', 'Mollets'],
    setup: [
      'Selle réglée à hauteur de hanche quand tu te tiens debout à côté du vélo.',
      'En bas du coup de pédale, le genou reste très légèrement fléchi.',
      'Pieds bien calés dans les cale-pieds ou sur les pédales.',
    ],
    execution: [
      'Pédale en cercles réguliers, en poussant puis en ramenant la pédale.',
      'Bassin stable sur la selle, sans balancer de gauche à droite.',
      'Buste gainé, mains posées sur le guidon sans s’y appuyer de tout son poids.',
    ],
    cues: [
      'Si le bassin bascule à chaque tour, la selle est trop haute.',
      'Genoux dans l’axe des pieds, ni rentrés ni ouverts.',
      'Monte la résistance plutôt que de mouliner dans le vide.',
    ],
    mistakes: [
      'Selle trop basse, qui fait travailler le genou très fléchi.',
      'Résistance si faible que les jambes tournent sans effort.',
      'Dos rond affaissé sur le guidon.',
    ],
    videoQuery: 'réglage selle vélo appartement technique',
  },
  {
    key: 'rameur',
    summary:
      'Un cardio qui fait travailler tout le corps à chaque coup : les jambes poussent, le dos et les bras tirent.',
    primaryMuscles: ['Quadriceps', 'Dorsaux'],
    secondaryMuscles: ['Fessiers', 'Ischio-jambiers', 'Biceps', 'Rhomboïdes'],
    setup: [
      'Pieds sanglés, la sangle passant sur le haut du pied.',
      'Poignée tenue à pleines mains, bras tendus.',
      'Assis droit, tibias verticaux, prêt à pousser.',
    ],
    execution: [
      'Pousse d’abord avec les jambes, bras encore tendus.',
      'Une fois les jambes presque tendues, bascule légèrement le buste en arrière.',
      'Termine en tirant la poignée vers le bas des côtes, coudes près du corps.',
      'Reviens dans l’ordre inverse : bras, buste, puis jambes.',
    ],
    cues: [
      'Jambes, buste, bras à l’aller ; bras, buste, jambes au retour.',
      'L’essentiel de la puissance vient des jambes.',
      'Le retour est plus lent que la poussée.',
    ],
    mistakes: [
      'Tirer avec les bras avant d’avoir poussé avec les jambes.',
      'Dos rond en avant de la glissière.',
      'Genoux qui remontent avant que la poignée ne les ait dépassés.',
    ],
    videoQuery: 'technique rameur concept2',
  },
];
