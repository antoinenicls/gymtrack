/**
 * iPhone ou iPad, quel que soit le navigateur : sur iOS, tous passent par le
 * moteur de Safari, et partagent donc ses regles audio.
 *
 * Depuis iPadOS 13, Safari se presente comme un Mac : seul l'ecran tactile le
 * trahit.
 */
export const isIOS: boolean =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
