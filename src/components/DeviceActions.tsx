"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { Monitor } from "lucide-react";
import { StoreBadge, WindowsButton } from "@/components/StoreBadges";
import { pickPlatform, type Platform } from "@/components/platform";

/**
 * The bottom of each product card (Home's "What you get" and /download's tiles): one distinct,
 * full-width button for the best option on this device, and any other option smaller above it.
 *
 * The server renders the laptop/desktop case; the visitor's device is read after mount. The
 * action area has one fixed minimum height in every case, so the swap never moves the page.
 * Nothing animates.
 */

function usePlatform(): Platform {
  const [platform, setPlatform] = useState<Platform>("desktop");
  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    setPlatform(pickPlatform(nav.userAgent, nav.userAgentData?.platform, nav.maxTouchPoints));
  }, []);
  return platform;
}

/** One height for every card's action area: a small option (44px) + gap + the full button (54px). */
function ActionArea({ children }: { children: ReactNode }) {
  return <div className="flex min-h-[106px] flex-col justify-end gap-2">{children}</div>;
}

const FULL = "flex h-[54px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-[10px] px-3 text-[15px] font-bold sm:text-[16px]";

/**
 * StoreDesk Desktop: "Download for Windows" (the white Windows button). On a phone,
 * where it cannot be installed, the same place says "Get it on your PC" and goes to the download.
 */
export function DesktopAction({ href, phoneHref = "/download#desktop" }: { href: string; phoneHref?: string }) {
  const platform = usePlatform();
  const onPhone = platform !== "desktop";
  return (
    <ActionArea>
      {onPhone ? (
        <a href={phoneHref} className={`${FULL} sd-btn !rounded-[10px]`}>
          <Monitor className="h-5 w-5 shrink-0" aria-hidden />
          Get it on your PC
        </a>
      ) : (
        <WindowsButton href={href} label="Download for Windows" size="full" />
      )}
    </ActionArea>
  );
}

/**
 * StoreDesk Mobile: on an iPhone the App Store is the full-width button and Google Play sits small
 * above it; on Android the other way round; on a laptop both badges, side by side, equal width.
 */
export function MobileActions() {
  const platform = usePlatform();
  if (platform === "ios" || platform === "android") {
    const best = platform === "ios" ? "apple" : "play";
    const other = platform === "ios" ? "play" : "apple";
    return (
      <ActionArea>
        <div>
          <StoreBadge store={other} size="small" />
        </div>
        <StoreBadge store={best} size="full" />
      </ActionArea>
    );
  }
  return (
    <ActionArea>
      <div className="grid grid-cols-2 gap-2">
        <StoreBadge store="play" size="half" />
        <StoreBadge store="apple" size="half" />
      </div>
    </ActionArea>
  );
}

/** StoreDesk Lottery: one full-width violet button with the StoreDesk Lottery icon. */
export function LotteryAction({ href, label }: { href: string; label: string }) {
  return (
    <ActionArea>
      <a href={href} className={`${FULL} bg-[var(--violet-ink)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[#4c33b8]`}>
        <Image src="/brand/lottery/lottery-mark.png" alt="" width={128} height={128} className="h-6 w-6 shrink-0" />
        {label}
      </a>
    </ActionArea>
  );
}
