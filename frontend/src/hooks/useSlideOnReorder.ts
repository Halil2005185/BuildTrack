import { useLayoutEffect, useRef } from 'react';

// Slide animation for lists that change order (Stages table, Schedule).
//
// How it works:
// 1. After every render we remember where each row is (its distance from the top).
// 2. When the order changes, each row is drawn in its new place, then moved back to its
//    old place with a transform and slid to the new place.
//
// Usage:
//   const rememberRow = useSlideOnReorder(stages.map((s) => s.id).join(','));
//   <div ref={(row) => rememberRow(stage.id, row)}>...</div>
export function useSlideOnReorder(orderKey: string) {
  const rows = useRef(new Map<string, HTMLElement>());
  const lastPositions = useRef(new Map<string, number>());
  const lastOrderKey = useRef(orderKey);

  // Runs after every render (no dependency list on purpose).
  useLayoutEffect(() => {
    const orderChanged = lastOrderKey.current !== orderKey;
    lastOrderKey.current = orderKey;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (orderChanged && !reduceMotion) {
      rows.current.forEach((row, key) => {
        const oldTop = lastPositions.current.get(key);
        if (oldTop === undefined) return;
        const distance = oldTop - row.offsetTop;
        if (distance === 0) return;
        row.animate(
          [{ transform: `translateY(${distance}px)` }, { transform: 'translateY(0)' }],
          { duration: 350, easing: 'ease-out' },
        );
      });
    }

    // Remember where every row is now, for the next change.
    const positions = new Map<string, number>();
    rows.current.forEach((row, key) => positions.set(key, row.offsetTop));
    lastPositions.current = positions;
  });

  // Give this to each row's `ref`, with a unique key.
  function rememberRow(key: string, row: HTMLElement | null) {
    if (row) rows.current.set(key, row);
    else rows.current.delete(key);
  }

  return rememberRow;
}
