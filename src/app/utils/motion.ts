import type { Transition, Variants } from 'motion/react';

/**
 * Tokens de motion partagés (approche Emil Kowalski).
 * - EASE_SNAPPY : interactions rapides / apparitions (ease-out exponentiel).
 * - EASE_DRAWER : drawers & modales (courbe type iOS / Vaul).
 * - SPRING_UI   : ressort sans rebond, interrompable (tap, toggles).
 */
export const EASE_SNAPPY: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];

export const SPRING_UI: Transition = { type: 'spring', stiffness: 450, damping: 32 };

/** Durées (secondes) — les sorties sont toujours plus rapides que les entrées. */
export const DURATION = {
  micro: 0.14,
  enter: 0.45,
  exit: 0.22
} as const;

/** Viewport standard pour les révélations au scroll (déclenchement précoce et fluide). */
export const REVEAL_VIEWPORT = { once: true, amount: 0.08 } as const;

/** Texte / blocs : légère montée + fondu (pas de scale pour ne pas déformer la typo). */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: DURATION.enter, ease: EASE_SNAPPY } }
};

/** Cartes : continuité spatiale depuis scale(0.97), jamais scale(0). */
export const popIn: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: DURATION.enter, ease: EASE_SNAPPY }
  }
};

/** Image de fond : fondu court avec un très léger dézoom. */
export const backdropIn: Variants = {
  hidden: { opacity: 0, scale: 1.08 },
  visible: { opacity: 1, scale: 1, transition: { duration: 1.4, ease: EASE_SNAPPY } }
};

/** Conteneur orchestrant l'apparition décalée de ses enfants. */
export const stagger = (staggerChildren = 0.06, delayChildren = 0): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren, delayChildren } }
});

/** Défilement doux qui respecte prefers-reduced-motion. */
export const scrollToId = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
};
