import { useEffect } from "react";

/** Lightning every half minute or so. The house lights up, and lib/sound follows with thunder. */
export function useStorm() {
  useEffect(() => {
    let timer = 0;
    const wait = (least: number) => { timer = window.setTimeout(() => { if (!document.hidden && !window.location.hash.endsWith("/intro")) window.dispatchEvent(new Event("lightning")); wait(18000); }, least + Math.random() * 20000); };
    wait(6000);
    return () => clearTimeout(timer);
  }, []);
}

/** Brightness t seconds after a strike: two soft flashes, well under three a second. */
export const flash = (t: number) => (t < 0 || t > 1.3 ? 0 : t < 0.5 ? Math.exp(-t * 7) * 0.7 : Math.exp(-(t - 0.5) * 5));
