"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { messageFor, signOut, type Me } from "../_lib/api";
import { portalHref, signInHref } from "../_lib/href";
import { usePortalSession } from "./PortalSession";
import { Alert, Button, Loading } from "./ui";

/**
 * Every signed-in page: the header (lockup → Your stores, the person's name, Sign out; on a phone the
 * name, email and Sign out sit in a small account menu) over a plain
 * wash. While the session is being read it shows a loading line; signed out, it sends the person to
 * sign in and brings them back here afterwards.
 */
export function SignedInShell({ children }: { children: (me: Me) => ReactNode }) {
  const { session, refresh } = usePortalSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (session.status === "signed-out") router.replace(signInHref(pathname));
  }, [session.status, router, pathname]);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--wash,#f4f6f8)]">
      <a href="#main" className="sd-skip-link">
        Skip to content
      </a>
      <PortalHeader user={session.status === "signed-in" ? session.user : undefined} />
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        {session.status === "signed-in" ? (
          children(session)
        ) : session.status === "error" ? (
          <Alert
            action={
              <Button variant="secondary" onClick={() => void refresh()}>
                Try again
              </Button>
            }
          >
            {session.message}
          </Alert>
        ) : (
          <Loading />
        )}
      </main>
    </div>
  );
}

function PortalHeader({ user }: { user?: { name: string; email: string } }) {
  const { clear } = usePortalSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSignOut() {
    setBusy(true);
    setError(null);
    try {
      await signOut();
      clear();
      router.replace(portalHref("/sign-in"));
    } catch (e) {
      setError(messageFor(e));
      setBusy(false);
    }
  }

  return (
    <header className="border-b border-[var(--line,#e1e6ec)] bg-white">
      <div className="mx-auto flex h-16 max-w-4xl items-center gap-3 px-4 sm:px-6">
        <Link href={portalHref("/")} className="inline-flex min-h-11 shrink-0 items-center" aria-label="Your stores">
          <Image src="/brand/logo-lockup-horizontal.png" alt="" width={900} height={250} priority className="h-8 w-auto" />
        </Link>
        {user && (
          <>
            {/* Tablet and up: the name beside Sign out. */}
            <div className="ml-auto hidden min-w-0 items-center gap-4 sm:flex">
              <span className="min-w-0 truncate text-[15px] font-semibold text-[var(--ink,#17202a)]" title={`${user.name} (${user.email})`}>
                {user.name}
              </span>
              <Button variant="secondary" busy={busy} onClick={onSignOut} className="shrink-0 px-3">
                {!busy && <LogOut className="h-4 w-4" aria-hidden />}
                Sign out
              </Button>
            </div>
            {/* Phone: one account button; the name, email and Sign out open under it. */}
            <AccountMenu user={user} busy={busy} onSignOut={onSignOut} />
          </>
        )}
      </div>
      {error && (
        <div className="mx-auto max-w-4xl px-4 pb-3 sm:px-6">
          <Alert>{error}</Alert>
        </div>
      )}
    </header>
  );
}

function AccountMenu({ user, busy, onSignOut }: { user: { name: string; email: string }; busy: boolean; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // Close on a route change, a tap outside, or Escape (which hands focus back to the button).
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative ml-auto sm:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-[var(--line-strong,#c3cedd)] bg-white px-2.5 text-[var(--ink,#17202a)] hover:bg-[var(--wash,#f4f6f8)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue,#1a63f4)]"
      >
        <UserRound className="h-5 w-5" aria-hidden />
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        <span className="sr-only">Account: {user.name}</span>
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-30 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-[var(--radius-md,12px)] border border-[var(--line,#e1e6ec)] bg-white p-4 shadow-[0_12px_32px_-12px_rgba(23,32,42,0.3)]"
        >
          <p className="break-words text-[16px] font-semibold text-[var(--ink,#17202a)]">{user.name}</p>
          <p className="mt-0.5 break-all text-[14px] text-[var(--muted,#475569)]">{user.email}</p>
          <Button variant="secondary" busy={busy} onClick={onSignOut} full className="mt-4">
            {!busy && <LogOut className="h-4 w-4" aria-hidden />}
            Sign out
          </Button>
        </div>
      )}
    </div>
  );
}
