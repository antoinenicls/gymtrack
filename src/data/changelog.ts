import type { ChangelogEntry } from '@/lib/whatsNew';

/**
 * Nouveautes montrees dans « Quoi de neuf » (voir `lib/whatsNew.ts`).
 *
 * Une entree par nouveaute VISIBLE pour l'athlete, ecrite pour lui : un titre
 * court, une ou deux phrases. Pas les petites retouches ni les corrections
 * internes. Id : `AAAA-MM-JJ-sujet` (date de sortie). La plus recente en haut.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: '2026-12-08-mode-silencieux',
    title: 'Le son passe le mode silencieux',
    body: 'Sur iPhone, active « Même en mode silencieux » dans les réglages : la fin du repos sonne même interrupteur silence enclenché. La musique d’une autre app se met alors en pause pendant la séance.',
  },
  {
    id: '2026-12-08-theme-sombre',
    title: 'Thème sombre',
    body: 'GymTrack suit maintenant le mode sombre de ton téléphone. Pour forcer le clair ou le sombre : Réglages › Apparence.',
  },
  {
    id: '2026-12-07-duree-tapis',
    title: 'Gainage, cardio et tapis au chrono',
    body: 'Un exercice peut se noter en durée au lieu de répétitions, ou en durée, vitesse et inclinaison pour le tapis. À choisir sur sa fiche, dans « Séries notées en ». Marche inclinée, course sur tapis, vélo et rameur rejoignent le catalogue.',
  },
  {
    id: '2026-12-05-confirmer-suppression',
    title: 'Plus de suppression par mégarde',
    body: 'En séance, supprimer une série ou retirer un exercice demande deux touches : la première passe le bouton au rouge, la seconde confirme.',
  },
  {
    id: '2026-12-05-repos-defaut',
    title: 'Ton repos par défaut',
    body: 'Dans les réglages, choisis un même temps de repos pour tous les exercices que tu ajoutes, ou garde celui adapté à chaque exercice.',
  },
  {
    id: '2026-12-05-deplacer',
    title: 'Déplacer au doigt',
    body: 'Fini les flèches : touche « Déplacer », les cartes frémissent, maintiens-en une et fais-la glisser à sa place. Pour tes séances, tes dossiers, les exercices d’une séance et les cartes d’analyse.',
  },
  {
    id: '2026-12-05-pictos-series',
    title: 'Types de série plus lisibles',
    body: 'Fini W, D et F : une flamme pour l’échauffement, une courbe qui descend pour la dégressive, et une tête de mort rouge en coin pour une série à l’échec.',
  },
  {
    id: '2026-12-05-reprendre-reste',
    title: 'La reprise retrouve tout',
    body: 'Reprendre une séance la rouvre telle que tu l’avais laissée : séries pas encore faites, exercices pas commencés et leurs notes compris.',
  },
  {
    id: '2026-11-29-reprendre',
    title: 'Reprendre une séance terminée',
    body: 'Terminée trop tôt ? « Reprendre la séance » depuis le récapitulatif ou l’historique, puis finis-la normalement.',
  },
  {
    id: '2026-11-29-adducteurs',
    title: 'Catégorie Adducteurs',
    body: 'Un groupe à part, avec l’adduction machine. Tes exercices existants se déplacent depuis leur fiche.',
  },
  {
    id: '2026-11-28-supprimer',
    title: 'Supprimer une séance plus vite',
    body: 'Directement depuis son « … » dans Mes séances. Deux taps : le premier arme le bouton, le second supprime.',
  },
  {
    id: '2026-11-28-dupliquer',
    title: 'Dupliquer une séance ou un dossier',
    body: 'Touche « … » sur une séance ou un dossier, dans Mes séances. Un dossier se copie avec toutes ses séances.',
  },
  {
    id: '2026-11-18-quoi-de-neuf',
    title: 'Les nouveautés, à l’ouverture',
    body: 'Elles s’affichent ici une seule fois. Tu les retrouves dans Profil › Réglages.',
  },
  {
    id: '2026-11-12-android',
    title: 'Séance plus fluide sur Android',
    body: 'La séance en cours défile enfin au doigt.',
  },
  {
    id: '2026-11-06-analyse',
    title: 'Analyse de programme enrichie',
    body: 'Les muscles que ton programme oublie sont maintenant visibles.',
  },
  {
    id: '2026-11-06-effort',
    title: 'RIR ou RPE, au choix',
    body: 'Note ton effort comme tu préfères. Et une flamme de régularité, et des séries à insérer dans l’éditeur.',
  },
  {
    id: '2026-11-06-avis',
    title: 'Donne ton avis',
    body: 'Une idée, un bug ? « Donner mon avis » dans le Profil et les Réglages.',
  },
];
