import { useEffect, useState } from 'react';

export const PAGE_WIDTH = 794; // A4 at 96 dpi

/** How far an A4 page must shrink to fit the width of an element. */
export function useFitZoom(ref, { padding = 48, min = 0.42 } = {}) {
  const [zoom, setZoom] = useState(0.68);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => {
      const available = el.clientWidth - padding;
      if (available > 0) setZoom(+Math.min(1, Math.max(min, available / PAGE_WIDTH)).toFixed(3));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, padding, min]);
  return zoom;
}
