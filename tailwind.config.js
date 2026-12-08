/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Theme sombre : classe `dark` sur <html>, posee par `lib/theme.ts`.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Tokens de la marque, communs aux apps et au site. Chaque couleur qui
        // change avec le theme lit une variable CSS (voir `styles/index.css`) :
        // les classes restent les memes, seul `html.dark` change les valeurs.
        // Format « r g b » pour garder les modificateurs d'opacite (`bg-ink/10`).
        ink: { DEFAULT: 'rgb(var(--ink) / <alpha-value>)', 2: 'rgb(var(--ink-2) / <alpha-value>)', 3: 'rgb(var(--ink-3) / <alpha-value>)' },
        line: { DEFAULT: 'var(--line)', 2: 'var(--line-2)' },
        // Fond de l'ecran, et des cartes / feuilles posees dessus. Les deux
        // sont blancs en clair ; en sombre, la carte se detache du noir.
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        // Element en relief sur `alt` (segment choisi d'un selecteur).
        raised: 'rgb(var(--raised) / <alpha-value>)',
        alt: 'rgb(var(--alt) / <alpha-value>)',
        accent: {
          DEFAULT: '#0A84FF',
          dark: '#0069D9',
          deep: '#0060DF',
          light: '#4DA3FF',
          soft: 'rgb(var(--accent-soft) / <alpha-value>)',
          border: 'rgb(var(--accent-border) / <alpha-value>)',
        },
        // Propres a GymTrack : etat valide et record personnel.
        done: {
          DEFAULT: '#10B981',
          soft: 'rgb(var(--done-soft) / <alpha-value>)',
          border: 'rgb(var(--done-border) / <alpha-value>)',
          // Texte d'un badge valide, lisible sur `done-soft`.
          ink: 'rgb(var(--done-ink) / <alpha-value>)',
        },
        pr: {
          DEFAULT: '#F59E0B',
          soft: 'rgb(var(--pr-soft) / <alpha-value>)',
          border: 'rgb(var(--pr-border) / <alpha-value>)',
          // Texte d'une note ou d'un badge record, lisible sur `pr-soft`.
          ink: 'rgb(var(--pr-ink) / <alpha-value>)',
        },
        // Record du mois : progres reel, mais pas le record absolu.
        month: { DEFAULT: '#8B5CF6', soft: 'rgb(var(--month-soft) / <alpha-value>)', border: 'rgb(var(--month-border) / <alpha-value>)' },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        // Les chiffres bruts : tabulaires, pour que les colonnes ne dansent pas.
        num: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '20px', pill: '980px' },
      transitionTimingFunction: { ease: 'cubic-bezier(.16, 1, .3, 1)' },
      spacing: {
        'safe-t': 'env(safe-area-inset-top)',
        'safe-b': 'env(safe-area-inset-bottom)',
      },
      keyframes: {
        'pr-pop': {
          '0%': { transform: 'scale(.6)', opacity: '0' },
          '60%': { transform: 'scale(1.12)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'slide-up': {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        'slide-down': {
          from: { transform: 'translateY(0)' },
          to: { transform: 'translateY(100%)' },
        },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-out': { from: { opacity: '1' }, to: { opacity: '0' } },
        /* Entree d'ecran : monte de quelques pixels en apparaissant, ce qui
           donne une direction au changement au lieu d'un simple clignotement. */
        'page-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        /* Entree de liste, jouee avec un decalage croissant par element. */
        'item-in': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(.94)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        /* Validation d'une serie : la coche rebondit une fois. */
        'check-pop': {
          '0%': { transform: 'scale(1)' },
          '45%': { transform: 'scale(1.22)' },
          '100%': { transform: 'scale(1)' },
        },
        /* Trace d'une courbe. `pathLength={1}` normalise la longueur du
           chemin, donc un dasharray de 1 couvre exactement le trace, quelle
           que soit sa forme — aucune mesure JavaScript n'est necessaire. */
        draw: {
          from: { strokeDasharray: '1', strokeDashoffset: '1' },
          to: { strokeDasharray: '1', strokeDashoffset: '0' },
        },
        /* Le chrono passe en accent dans ses dernieres secondes. */
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '.55' },
        },
        /* La flamme de regularite vacille, ancree a sa base. */
        flame: {
          '0%, 100%': { transform: 'scale(1, 1) rotate(0deg)' },
          '30%': { transform: 'scale(.97, 1.04) rotate(-1.5deg)' },
          '60%': { transform: 'scale(1.02, .98) rotate(1deg)' },
        },
      },
      animation: {
        'pr-pop': 'pr-pop .38s cubic-bezier(.16, 1, .3, 1)',
        'slide-up': 'slide-up .32s cubic-bezier(.16, 1, .3, 1)',
        'slide-down': 'slide-down .22s cubic-bezier(.4, 0, 1, 1) forwards',
        'fade-in': 'fade-in .2s ease-out',
        'fade-out': 'fade-out .2s ease-out forwards',
        'page-in': 'page-in .28s cubic-bezier(.16, 1, .3, 1)',
        'item-in': 'item-in .34s cubic-bezier(.16, 1, .3, 1) both',
        'scale-in': 'scale-in .22s cubic-bezier(.16, 1, .3, 1)',
        'check-pop': 'check-pop .3s cubic-bezier(.16, 1, .3, 1)',
        draw: 'draw .9s cubic-bezier(.16, 1, .3, 1) forwards',
        'pulse-soft': 'pulse-soft 1s ease-in-out infinite',
        flame: 'flame 2.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
