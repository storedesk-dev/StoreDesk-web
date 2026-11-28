"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { StackCards } from "@/components/StackCards";
import { Calculator, CheckCircle2, LayoutGrid, Mail, ScanBarcode, type LucideIcon } from "lucide-react";

/**
 * A pack's life, as stacking cards driven by scroll: confirm the order, receive into inventory,
 * activate on the rack, close every day, sold out. Each step is a large card (the StoreDesk Lottery
 * icon, the step number, its title and line on the left; the step's screen on the right, or on top on
 * a phone). Each card is sticky at a slightly lower offset than the one before, so as the page scrolls
 * (at its own speed: no scroll-jacking) the next card slides up over it, and the one beneath settles
 * back: it scales to about 0.95 and darkens a little, so a stack of edges shows behind the current card.
 * A slim indicator at the side shows the five steps, with the Lottery icon on the current one.
 *
 * The stacking is the shared StackCards (also Get the apps on a phone): each card's --cover (0 to 1,
 * how far the next card has slid over it) drives the scale and shade; only transform and opacity
 * move. With reduced motion
 * nothing sticks or moves: the five cards are a plain list. The stations are an ordered list, so
 * the order reads the same without the pictures.
 */

type Station = {
  name: string;
  line: string;
  icon: LucideIcon;
  tone: string;
  /** A real StoreDesk Lottery screen for this step, cropped to its top left; or an illustration. */
  shot?: { src: string; alt: string };
  picture?: LucideIcon;
};

/**
 * The real flow, in the owner's words and the Lottery app's own labels ("Update inventory", "Scan
 * each new pack", Activate, "Sold out"). Step 1 (the white packet) is drawn; steps 2 to 5 use
 * real screens.
 */
const STATIONS: Station[] = [
  {
    name: "Confirm the order",
    line: "Your Georgia Lottery order arrives in a white packet. Confirm the tickets against the order.",
    icon: Mail,
    tone: "text-[var(--blue-ink)] bg-[var(--blue-tint)]",
    picture: Mail
  },
  {
    name: "Receive into inventory",
    line: "Scan each pack in the packet. It's added to your stock as received.",
    icon: ScanBarcode,
    tone: "text-[var(--violet-ink)] bg-[var(--violet-tint)]",
    shot: { src: "/screenshots/lottery-receive-20261127.png", alt: "StoreDesk Lottery Update inventory: scanning new packs into stock" }
  },
  {
    name: "Activate on the rack",
    line: "When a box on the rack is empty, activate a new pack there. You see each box's last ticket and what's left.",
    icon: LayoutGrid,
    tone: "text-[var(--emerald-ink)] bg-[var(--emerald-tint)]",
    shot: { src: "/screenshots/lottery-rack-20261127.png", alt: "StoreDesk Lottery rack: each box with its game, last ticket and tickets left" }
  },
  {
    name: "Close every day",
    line: "At closing, scan the last ticket in each box. StoreDesk works out what sold and what the drawer owes, and makes the report.",
    icon: Calculator,
    tone: "text-[var(--amber-ink-2)] bg-[var(--amber-tint)]",
    shot: { src: "/screenshots/lottery-close-20261127.png", alt: "Closing the shift in StoreDesk Lottery: counted boxes in green and the next box to scan" }
  },
  {
    name: "Sold out",
    line: "When a pack's last ticket goes, mark it sold out.",
    icon: CheckCircle2,
    tone: "text-[var(--coral-ink)] bg-[var(--coral-tint)]",
    shot: { src: "/screenshots/lottery-packs-20261127.png", alt: "StoreDesk Lottery packs: every pack with its game, price, state and box" }
  }
];

/** One step's picture: the real screen, cropped to its top left, or the white packet drawn. */
function Picture({ station, index }: { station: Station; index: number }): ReactNode {
  if (station.shot) {
    return <Image src={station.shot.src} alt={station.shot.alt} fill sizes="(min-width: 768px) 640px, 100vw" className="object-cover object-left-top" />;
  }
  if (index === 0) {
    return (
      // The white packet the order arrives in: an envelope with a flap and a label.
      <span role="img" aria-label="The white packet a Georgia Lottery order arrives in" className="flex h-full items-center justify-center bg-[var(--blue-tint)]">
        <span className="relative h-[120px] w-[200px] rounded-lg border border-[var(--line-strong)] bg-white shadow-[var(--shadow-raised)] md:h-[150px] md:w-[250px]">
          <span className="absolute inset-x-0 top-0 h-0 w-0 border-x-[100px] border-t-[56px] border-x-transparent border-t-[#eef2f7] md:border-x-[125px] md:border-t-[70px]" />
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--blue-tint)] px-2 py-1 text-[12px] font-bold text-[var(--blue-ink)]">
            Georgia Lottery order
          </span>
        </span>
      </span>
    );
  }
  return station.picture ? (
    <span aria-hidden className={`flex h-full items-center justify-center ${station.tone}`}>
      <station.picture className="h-12 w-12" />
    </span>
  ) : null;
}

/** The StoreDesk Lottery icon. */
function LotteryIcon({ className, alt = "StoreDesk Lottery" }: { className: string; alt?: string }) {
  return <Image src="/brand/lottery/lottery-mark.png" alt={alt} width={128} height={128} className={className} />;
}

export function PackLife() {
  const [current, setCurrent] = useState(0);

  return (
    <div className="relative md:grid md:grid-cols-[40px_minmax(0,1fr)] md:gap-6">
      {/* The step indicator: five dots, the Lottery icon on the current step. Wide screens only. */}
      <div aria-hidden className="hidden md:block">
        <div className="sticky top-[calc(var(--header-h)+120px)] flex flex-col items-center gap-3 motion-reduce:hidden">
          {STATIONS.map((station, index) => (
            <span key={station.name} className="relative flex h-10 w-10 items-center justify-center">
              <span
                className={`h-2.5 w-2.5 rounded-full transition-[opacity,transform] duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] ${
                  index < current ? "bg-[var(--emerald)]" : "bg-[var(--line-strong)]"
                } ${index === current ? "scale-0 opacity-0" : "scale-100 opacity-100"}`}
              />
              <span
                className={`absolute inset-0 transition-[opacity,transform] duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] ${
                  index === current ? "scale-100 opacity-100" : "scale-50 opacity-0"
                }`}
              >
                <LotteryIcon alt="" className="h-10 w-10 drop-shadow-[0_4px_8px_rgba(2,20,40,0.25)]" />
              </span>
            </span>
          ))}
        </div>
      </div>

      <StackCards
        onCurrentChange={setCurrent}
        cardClassName="rounded-[28px] border border-white/80 bg-white shadow-[0_24px_60px_-28px_rgba(2,20,40,0.45)]"
      >
        {STATIONS.map((station, index) => (
          <div key={station.name} className="grid md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            {/* The step's screen: on top on a phone, on the right on wide screens. */}
            <div className="relative aspect-[16/10] overflow-hidden border-b border-[var(--line)] bg-[var(--wash)] md:order-last md:border-b-0 md:border-l">
              <Picture station={station} index={index} />
            </div>
            <div className="flex flex-col justify-center gap-3 p-5 md:p-8">
              <div className="flex items-center gap-3">
                <LotteryIcon alt="" className="h-9 w-9 md:h-11 md:w-11" />
                <span className="sd-num text-[14px] font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                  Step {index + 1} of {STATIONS.length}
                </span>
              </div>
              <h3 className="flex items-center gap-2.5 text-[22px] font-bold tracking-[-0.01em] md:text-[28px]">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${station.tone}`}>
                  <station.icon className="h-5 w-5" aria-hidden />
                </span>
                {station.name}
              </h3>
              <p className="text-[16px] leading-relaxed text-[var(--muted)] md:text-[17px]">{station.line}</p>
            </div>
          </div>
        ))}
      </StackCards>
    </div>
  );
}
