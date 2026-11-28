"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * A row of pills or tabs that may be wider than the screen (Home's Backoffice pages on a phone, the
 * Backoffice tabs, the contact topics). It scrolls sideways with snap and no scrollbar; the edge with
 * more to see fades, and a small glass arrow (36px) at that end scrolls by one pill. The active pill
 * (`active`, an index into the row's items) is centred when it changes. Nothing shows when the row fits.
 */
export function PillScroller({ children, active, className = "" }: { children: ReactNode; active?: number; className?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  /** The pills: the row's own items (the tablist's children, or the scroller's). */
  const items = () => {
    const row = track.current?.firstElementChild;
    return row ? ([...row.children] as HTMLElement[]) : [];
  };

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth;
      setMore({ left: el.scrollLeft > 2, right: el.scrollLeft < max - 2 });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      resize.disconnect();
    };
  }, []);

  // Centre the active pill when it changes (sideways only: the page never jumps).
  const first = useRef(true);
  useEffect(() => {
    const el = track.current;
    const pill = active == null ? undefined : items()[active];
    if (!el || !pill) return;
    if (first.current) {
      first.current = false;
      if (active === 0) return;
    }
    const left = pill.offsetLeft - (el.clientWidth - pill.offsetWidth) / 2;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
  }, [active]);

  function step(direction: 1 | -1) {
    const el = track.current;
    if (!el) return;
    const pills = items();
    const edge = direction > 0 ? el.scrollLeft + el.clientWidth : el.scrollLeft;
    // The first pill cut by that edge, brought fully into view.
    const target =
      direction > 0
        ? pills.find((p) => p.offsetLeft + p.offsetWidth > edge + 1)
        : [...pills].reverse().find((p) => p.offsetLeft < edge - 1);
    const left = target ? (direction > 0 ? target.offsetLeft + target.offsetWidth - el.clientWidth + 44 : target.offsetLeft - 44) : el.scrollLeft + direction * 120;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
  }

  const arrow =
    "absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-white/80 text-[var(--ink)] shadow-[0_4px_12px_rgba(23,32,42,0.15)] backdrop-blur-md transition-opacity duration-150";

  return (
    <div className={`relative ${className}`}>
      <div
        ref={track}
        className="snap-x snap-proximity scroll-px-11 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*>*]:snap-start"
        style={{
          WebkitMaskImage: `linear-gradient(to right, ${more.left ? "transparent, #000 40px" : "#000, #000"}, ${more.right ? "#000 calc(100% - 40px), transparent" : "#000"})`,
          maskImage: `linear-gradient(to right, ${more.left ? "transparent, #000 40px" : "#000, #000"}, ${more.right ? "#000 calc(100% - 40px), transparent" : "#000"})`
        }}
      >
        {children}
      </div>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={() => step(-1)}
        className={`${arrow} left-0 ${more.left ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={() => step(1)}
        className={`${arrow} right-0 ${more.right ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
