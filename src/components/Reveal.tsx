"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * The one reveal-on-scroll for the public pages (mounted once, in PageFrame). Mark a block with
 * `data-reveal` ("" rises 12px; "left" / "right" slide in from that side; "scale" grows from 0.96) and
 * its children with `data-reveal-item` (plus `style={{ "--i": n }}` for a 70ms stagger; "pop" for a
 * small scale-in). When the block scrolls into view it gets `data-shown` and globals.css plays the
 * entrance once (opacity and the individual translate / scale properties, so hover transforms keep
 * working).
 *
 * Nothing is hidden until this runs: blocks already on screen are marked shown first (no animation
 * for words that were there at load), and only then does `html.sd-reveal-ready` hide the rest. With
 * reduced motion it never runs, so every block is simply there.
 */
export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const blocks = [...document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])")];
    const pending: HTMLElement[] = [];
    for (const block of blocks) {
      const box = block.getBoundingClientRect();
      if (box.top < window.innerHeight && box.bottom > 0) block.dataset.shown = "now";
      else pending.push(block);
    }
    document.documentElement.classList.add("sd-reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.shown = "yes";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0 }
    );
    pending.forEach((block) => observer.observe(block));
    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
