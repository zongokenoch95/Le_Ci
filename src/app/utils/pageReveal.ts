import { useSyncExternalStore } from 'react';

/**
 * Signal global « le loader d'ouverture est en train de disparaître ».
 * Permet aux animations d'entrée (hero) de démarrer quand la page devient
 * réellement visible, au lieu de se jouer sous le loader.
 */
let revealed = false;
const listeners = new Set<() => void>();

export const markPageRevealed = () => {
  if (revealed) return;
  revealed = true;
  listeners.forEach((l) => l());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const usePageRevealed = () =>
  useSyncExternalStore(
    subscribe,
    () => revealed,
    () => revealed
  );
