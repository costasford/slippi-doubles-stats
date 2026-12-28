import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * One game's place on the page. Every game read is on the one page now (the owner's choice of 27 Dec 2026, "Scroll,
 * tabs jump"), and a night can be thirty games, so a game is drawn only once the visitor scrolls near it, or jumps to
 * it from its tab (`force`). Until then it holds a guessed height, so that the page's length, the scroll bar and the
 * other games' places are roughly right. Once drawn it stays drawn: taking a game off again would move the page under
 * the visitor.
 */
export function LazySection({ id, force, estimate = 1400, children }: { id: string; force?: boolean; estimate?: number; children: () => ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  // Forced, it is drawn in the same render, so that a jump's scroll, a frame later, finds it drawn.
  const drawn = seen || !!force;
  useEffect(() => {
    if (seen) return;
    if (force) {
      setSeen(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    // Drawn a screen or so before it comes into view, so that scrolling meets a finished game.
    const io = new IntersectionObserver((entries) => entries.some((s) => s.isIntersecting) && setSeen(true), { rootMargin: "1500px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, force]);
  return (
    <section id={id} ref={ref} className="game-slot" style={drawn ? undefined : { minHeight: estimate }}>
      {drawn ? children() : null}
    </section>
  );
}
