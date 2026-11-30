import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const scrollPositions = new Map<string, number>();
const STORAGE_PREFIX = 'leci_scroll_pos:';

function saveScrollPosition(key: string, y: number) {
  scrollPositions.set(key, y);
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, String(y));
  } catch {
    // Ignore storage quota errors
  }
}

function getSavedScrollPosition(key: string): number | undefined {
  if (scrollPositions.has(key)) {
    return scrollPositions.get(key);
  }
  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        scrollPositions.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return undefined;
}

/**
 * Composant ScrollToTop
 * - Remonte en haut lors d'une nouvelle navigation (PUSH / REPLACE).
 * - Restaure la position exacte de défilement lors d'un retour/suivant (POP)
 *   afin de revenir sur la partie de la page où l'utilisateur se trouvait.
 */
export function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const activeKeyRef = useRef<string>(location.key);
  const isRestoringRef = useRef<boolean>(false);

  // Désactiver la restauration automatique du navigateur pour gérer la restauration SPA avec précision
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Enregistrer en continu la position de défilement pour l'entrée d'historique courante
  useEffect(() => {
    const handleScroll = () => {
      if (isRestoringRef.current) return;
      saveScrollPosition(activeKeyRef.current, window.scrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useLayoutEffect(() => {
    activeKeyRef.current = location.key;

    if (navigationType === 'POP') {
      const savedY = getSavedScrollPosition(location.key);
      if (savedY === undefined) {
        return;
      }

      isRestoringRef.current = true;
      let cancelled = false;

      const cancelRestore = () => {
        if (cancelled) return;
        cancelled = true;
        isRestoringRef.current = false;
      };

      const attemptRestore = () => {
        if (cancelled) return false;
        window.scrollTo({ top: savedY, left: 0, behavior: 'instant' });
        const maxScrollable = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        return maxScrollable >= savedY - 2 && Math.abs(window.scrollY - savedY) <= 2;
      };

      // Tentative immédiate puis suivi du redimensionnement si du contenu asynchrone charge
      const doneImmediately = attemptRestore();
      if (doneImmediately) {
        requestAnimationFrame(() => {
          isRestoringRef.current = false;
        });
        return;
      }

      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              if (attemptRestore()) {
                cancelRestore();
                resizeObserver?.disconnect();
              }
            })
          : null;

      if (resizeObserver && document.body) {
        resizeObserver.observe(document.body);
      }

      const rafId = requestAnimationFrame(() => {
        if (attemptRestore()) {
          cancelRestore();
          resizeObserver?.disconnect();
        }
      });

      const stopEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      const onUserInput = () => {
        cancelRestore();
        resizeObserver?.disconnect();
      };
      stopEvents.forEach((ev) => window.addEventListener(ev, onUserInput, { passive: true, once: true }));

      const timeoutId = window.setTimeout(() => {
        if (!cancelled) {
          attemptRestore();
          cancelRestore();
          resizeObserver?.disconnect();
        }
      }, 1500);

      return () => {
        cancelled = true;
        isRestoringRef.current = false;
        cancelAnimationFrame(rafId);
        window.clearTimeout(timeoutId);
        resizeObserver?.disconnect();
        stopEvents.forEach((ev) => window.removeEventListener(ev, onUserInput));
      };
    }

    // Nouvelle navigation (PUSH / REPLACE) : remonter tout en haut sauf ancre explicite
    isRestoringRef.current = false;
    if (!location.hash) {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: 'instant'
      });
    }
  }, [location.key, location.pathname, location.search, location.hash, navigationType]);

  return null;
}
