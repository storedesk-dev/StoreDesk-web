"use client";

import { Children, useEffect, useRef, type ReactNode } from "react";

/**
 * Stacking cards, driven by scroll (A pack's life on every width; Get the apps on a phone). Each card
 * is sticky a little lower than the one before (8px on a phone, 16px from md), so as the page scrolls,
 * at its own speed (no scroll-jacking), the next card slides up over it and the one beneath settles
 * back: it scales to about 0.95 and darkens a little, leaving a stack of edges behind the current card.
 *
 * One requestAnimationFrame scroll handler sets each card's --cover (0 to 1: how far the next card has
 * slid over it; globals.css turns it into a scale and a shade) and reports the current card. Only
 * transform and opacity move. With reduced motion nothing sticks or moves: the cards are a plain list.
 */
export function StackCards({
  children,
  label,
  gap = "gap-[28svh]",
  className = "",
  cardClassName = "",
  onCurrentChange
}: {
  children: ReactNode;
  /** The list's accessible name, where the section heading doesn't give it one. */
  label?: string;
  /** The scroll between two cards (a Tailwind gap class). */
  gap?: string;
  className?: string;
  /** The card's shell: its radius, border, background and shadow. */
  cardClassName?: string;
  /** The card that has reached the upper half of the screen. */
  onCurrentChange?: (index: number) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  const report = useRef(onCurrentChange);
  report.current = onCurrentChange;
  const items = Children.toArray(children);

  useEffect(() => {
    const ol = list.current;
    if (!ol || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = [...ol.querySelectorAll<HTMLElement>(":scope > [data-stack-card]")];
    let frame = 0;
    let shown = -1;
    const update = () => {
      frame = 0;
      let now = 0;
      cards.forEach((card, i) => {
        const box = card.getBoundingClientRect();
        const next = cards[i + 1]?.getBoundingClientRect();
        const cover = next && box.height > 0 ? Math.min(1, Math.max(0, (box.bottom - next.top) / box.height)) : 0;
        card.style.setProperty("--cover", cover.toFixed(3));
        if (box.top < window.innerHeight * 0.5) now = i;
      });
      if (now !== shown) {
        shown = now;
        report.current?.(now);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items.length]);

  return (
    <ol ref={list} aria-label={label} className={`relative grid pb-4 motion-reduce:gap-5 ${gap} ${className}`}>
      {items.map((item, index) => (
        <li
          key={index}
          data-stack-card
          className="sticky motion-reduce:static"
          style={{ top: `calc(var(--header-h) + 16px + ${index} * var(--sd-stack-step))` }}
        >
          <div className={`sd-stack-card relative overflow-hidden ${cardClassName}`}>
            {item}
            {/* Darkens a little as the next card slides over. */}
            <span aria-hidden className="sd-stack-shade pointer-events-none absolute inset-0 bg-[#0b1b2b]" />
          </div>
        </li>
      ))}
    </ol>
  );
}
