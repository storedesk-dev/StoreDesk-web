"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Cards in a row. Below md a horizontal snap carousel: each card about 84% of the screen, the next
 * one peeking, and dots in our colours under it (each dot a button that scrolls to its card). From
 * md a plain grid of `columns`. The server renders the same markup; the dots only track the scroll.
 */
export function CardCarousel({ children, label, columns = 3 }: { children: ReactNode; label: string; columns?: 2 | 3 | "2-3" | "2+3" }) {
  const items = Children.toArray(children);
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const cards = [...el.children] as HTMLElement[];
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      cards.forEach((card, i) => {
        if (Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid) < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - mid)) best = i;
      });
      setActive(best);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  function go(index: number) {
    const el = track.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (!el || !card) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
  }

  // "2+3": two wide cards, then three (five cards, no empty slot); on md two across with the fifth full width.
  const grid =
    columns === 2
      ? "md:grid-cols-2"
      : columns === "2-3"
        ? "md:grid-cols-2 lg:grid-cols-3"
        : columns === "2+3"
          ? "md:grid-cols-2 lg:grid-cols-6"
          : "md:grid-cols-3";
  const span = (i: number) =>
    columns !== "2+3" ? "" : i < 2 ? "lg:col-span-3" : i === items.length - 1 && items.length % 2 === 1 ? "md:col-span-2 lg:col-span-2" : "lg:col-span-2";

  return (
    <div>
      <ul
        ref={track}
        aria-label={label}
        className={`-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 md:mx-0 md:grid md:gap-5 md:overflow-visible md:px-0 ${grid} [&::-webkit-scrollbar]:hidden`}
      >
        {items.map((item, i) => (
          <li key={i} data-reveal-item={i % 2 ? "right" : "left"} style={{ ["--i" as string]: i }} className={`w-[84%] max-w-[420px] shrink-0 snap-center md:w-auto md:max-w-none ${span(i)}`}>
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-center gap-2 md:hidden">
        {items.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show card ${i + 1} of ${items.length}`}
            aria-current={i === active ? "true" : undefined}
            className="flex h-11 w-7 items-center justify-center"
          >
            <span className={`block h-2.5 rounded-full transition-all ${i === active ? "w-6 bg-[var(--emerald)]" : "w-2.5 bg-[var(--line-strong)]"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
