import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { portalHref } from "../_lib/href";

/**
 * The sign-in, sign-up, verify and forgot-password pages: a white glass card over a soft white,
 * blue and green background. The colour sits in two faint, wide washes at opposite corners, so it
 * reads as light on paper rather than a gradient.
 */
const BACKDROP: React.CSSProperties = {
  backgroundColor: "#f8fafc",
  backgroundImage:
    "radial-gradient(55% 45% at 8% 0%, rgba(26, 99, 244, 0.10), transparent 70%)," +
    "radial-gradient(50% 45% at 100% 100%, rgba(4, 120, 87, 0.10), transparent 70%)," +
    "radial-gradient(40% 35% at 90% 10%, rgba(0, 168, 123, 0.06), transparent 70%)"
};

export function AuthFrame({ title, lede, children, footer }: { title: string; lede?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div style={BACKDROP} className="flex min-h-dvh flex-col items-center px-3 pb-8 pt-5 sm:px-4 sm:py-14">
      <a href="#main" className="sd-skip-link">
        Skip to content
      </a>
      <Link href={portalHref("/")} className="inline-flex min-h-11 items-center" aria-label="StoreDesk portal home">
        <Image src="/brand/logo-lockup-horizontal.png" alt="" width={900} height={250} priority className="h-9 w-auto" />
      </Link>
      <main
        id="main"
        className="mt-4 w-full max-w-[26rem] rounded-[var(--radius-lg,20px)] border border-white/80 bg-white/85 px-5 py-6 shadow-[0_1px_2px_rgba(23,32,42,0.06),0_18px_40px_-20px_rgba(23,32,42,0.25)] backdrop-blur-md sm:mt-6 sm:p-8"
      >
        <h1 className="text-[24px] font-extrabold sm:text-[26px] leading-tight tracking-tight text-[var(--ink,#17202a)]">{title}</h1>
        {lede && <p className="mt-2 text-[16px] text-[var(--muted,#475569)]">{lede}</p>}
        <div className="mt-6">{children}</div>
      </main>
      {footer && <div className="mt-3 text-center text-[15px] text-[var(--muted,#475569)] sm:mt-5 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">{footer}</div>}
    </div>
  );
}
