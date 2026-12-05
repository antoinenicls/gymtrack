/**
 * Reordonner une liste au doigt : on maintient un element, il se souleve, on
 * le fait glisser entre les autres qui s'ecartent pour lui faire place.
 *
 * Il faut MAINTENIR un court instant avant que l'element se souleve : un
 * glissement immediat interdirait de faire defiler une longue liste. Si le
 * doigt bouge avant, c'est un defilement, on laisse faire.
 *
 * Les positions sont posees directement sur les elements (transform), sans
 * passer par React : un rendu a chaque pixel ferait saccader le geste. React
 * n'apprend que le debut et la fin du glisser.
 *
 * Pres du haut ou du bas de la zone qui defile, la liste defile toute seule.
 *
 * Repris tel quel de StretchTrack, avec un seul ajout : tant qu'un element est
 * souleve, `data-sorting` est pose sur <html>. Les feuilles (useSheetDrag) le
 * lisent pour ne pas se laisser tirer vers le bas en meme temps que l'element
 * qu'on deplace a l'interieur.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

/** Maintien avant que l'element se souleve. */
const HOLD_MS = 200;
/** Au-dela, le doigt a bouge : c'est un defilement, pas un maintien. */
const SLOP_PX = 8;
/** Bande, en haut et en bas de la zone, ou la liste defile toute seule. */
const EDGE_PX = 70;
const MAX_SCROLL_PX = 14;

interface Drag {
  from: number;
  pointerId: number;
  startY: number;
  y: number;
  startScroll: number;
  /** Centres et hauteurs mesures au soulevement, en coordonnees de la liste. */
  centers: number[];
  heights: number[];
  gap: number;
  to: number;
}

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if ((overflowY === 'auto' || overflowY === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement as HTMLElement | null;
}

export function useSortable({
  enabled,
  onMove,
}: {
  enabled: boolean;
  onMove: (from: number, to: number) => void;
}): {
  /** Index de l'element souleve. */
  dragging: number | null;
  bind: (index: number) => {
    ref: (el: HTMLElement | null) => void;
    onPointerDown: (e: ReactPointerEvent) => void;
    style: CSSProperties;
  };
} {
  const [dragging, setDragging] = useState<number | null>(null);
  const els = useRef<(HTMLElement | null)[]>([]);
  const drag = useRef<Drag | null>(null);
  const scroller = useRef<HTMLElement | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => () => cleanup.current?.(), []);

  const layout = useCallback(() => {
    const d = drag.current;
    if (!d) return;
    const scrollDelta = (scroller.current?.scrollTop ?? 0) - d.startScroll;
    const dy = d.y - d.startY + scrollDelta;
    const center = d.centers[d.from]! + dy;

    let to = d.from;
    for (let i = d.from + 1; i < d.centers.length; i += 1) if (center > d.centers[i]!) to = i;
    for (let i = d.from - 1; i >= 0; i -= 1) if (center < d.centers[i]!) to = i;
    if (to !== d.to) navigator.vibrate?.(8);
    d.to = to;

    const shift = d.heights[d.from]! + d.gap;
    els.current.forEach((el, i) => {
      if (!el) return;
      if (i === d.from) {
        el.style.transform = `translateY(${dy}px) scale(1.03)`;
        return;
      }
      const offset = d.from < to && i > d.from && i <= to ? -shift : d.from > to && i < d.from && i >= to ? shift : 0;
      el.style.transform = offset ? `translateY(${offset}px)` : '';
    });
  }, []);

  const finish = useCallback((commit: boolean) => {
    const d = drag.current;
    cleanup.current?.();
    cleanup.current = null;
    drag.current = null;
    delete document.documentElement.dataset.sorting;
    if (!d) return;
    // Remise a zero sans transition : React replace les elements dans le
    // nouvel ordre au meme instant, rien ne doit glisser une seconde fois.
    els.current.forEach((el) => {
      if (!el) return;
      el.style.transition = 'none';
      el.style.transform = '';
      requestAnimationFrame(() => {
        el.style.transition = '';
      });
    });
    setDragging(null);
    if (commit && d.to !== d.from) onMoveRef.current(d.from, d.to);
  }, []);

  const lift = useCallback(
    (index: number, pointerId: number, y: number) => {
      const el = els.current[index];
      if (!el) return;
      scroller.current = scrollParent(el);
      const rects = els.current.map((e) => e?.getBoundingClientRect() ?? null);
      const first = rects[0];
      const second = rects[1];
      drag.current = {
        from: index,
        to: index,
        pointerId,
        startY: y,
        y,
        startScroll: scroller.current?.scrollTop ?? 0,
        centers: rects.map((r) => (r ? r.top + r.height / 2 : 0)),
        heights: rects.map((r) => r?.height ?? 0),
        gap: first && second ? Math.max(0, second.top - first.bottom) : 0,
      };
      document.documentElement.dataset.sorting = '1';
      navigator.vibrate?.(15);
      setDragging(index);
    },
    [],
  );

  const bind = useCallback(
    (index: number) => ({
      ref: (el: HTMLElement | null) => {
        els.current[index] = el;
      },
      style: {
        position: 'relative',
        zIndex: dragging === index ? 20 : undefined,
        transition: dragging !== null && dragging !== index ? 'transform 220ms cubic-bezier(.16, 1, .3, 1)' : 'none',
        touchAction: dragging !== null ? 'none' : undefined,
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
      } as CSSProperties,
      onPointerDown: (e: ReactPointerEvent) => {
        if (!enabled || drag.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
        cleanup.current?.();
        const startX = e.clientX;
        const startY = e.clientY;
        const pointerId = e.pointerId;
        let lifted = false;
        let lastY = startY;
        let raf = 0;

        const timer = window.setTimeout(() => {
          lifted = true;
          lift(index, pointerId, lastY);
          const step = () => {
            const d = drag.current;
            const sc = scroller.current;
            if (!d || !sc) return;
            const box = sc === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : sc.getBoundingClientRect();
            const speed =
              d.y < box.top + EDGE_PX
                ? -MAX_SCROLL_PX * Math.min(1, (box.top + EDGE_PX - d.y) / EDGE_PX)
                : d.y > box.bottom - EDGE_PX
                  ? MAX_SCROLL_PX * Math.min(1, (d.y - (box.bottom - EDGE_PX)) / EDGE_PX)
                  : 0;
            if (speed) {
              sc.scrollTop += speed;
              layout();
            }
            raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
        }, HOLD_MS);

        const move = (ev: PointerEvent) => {
          if (ev.pointerId !== pointerId) return;
          lastY = ev.clientY;
          if (!lifted) {
            if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > SLOP_PX) finish(false);
            return;
          }
          if (drag.current) {
            drag.current.y = ev.clientY;
            layout();
          }
        };
        // Une fois souleve, le doigt deplace l'element, pas la page.
        const blockScroll = (ev: TouchEvent) => {
          if (lifted) ev.preventDefault();
        };
        const up = (ev: PointerEvent) => {
          if (ev.pointerId !== pointerId) return;
          if (lifted) {
            // Le relachement ne doit pas declencher le bouton sous le doigt.
            const swallow = (c: MouseEvent) => {
              c.stopPropagation();
              c.preventDefault();
            };
            window.addEventListener('click', swallow, { capture: true, once: true });
            window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 50);
          }
          finish(lifted && ev.type === 'pointerup');
        };
        const menu = (ev: Event) => ev.preventDefault();

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
        window.addEventListener('contextmenu', menu);
        document.addEventListener('touchmove', blockScroll, { passive: false });
        cleanup.current = () => {
          window.clearTimeout(timer);
          cancelAnimationFrame(raf);
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', up);
          window.removeEventListener('contextmenu', menu);
          document.removeEventListener('touchmove', blockScroll);
        };
      },
    }),
    [enabled, dragging, lift, layout, finish],
  );

  return { dragging, bind };
}

