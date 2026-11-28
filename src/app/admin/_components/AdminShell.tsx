"use client";

import Link from "next/link";
import { BrandLockup } from "./BrandLockup";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { History, Home, LogOut, Menu as MenuIcon, Plus, Store, X } from "lucide-react";
import { api } from "../_lib/api";
import { cx } from "./ui";
import { StoreSearch } from "./StoreSearch";

/**
 * The admin console's frame (docs/design/site-redesign-2026-11.md, "Admin console"): Home · Stores ·
 * Activity on the left, and a "New store" button in the top bar of every page. A store is the
 * tenant (D-22), so there is nothing above it to navigate to. Below `md` the nav folds into a
 * menu in a compact top bar.
 */
const NAV = [
  { href: "/admin", label: "Home", icon: Home, exact: true },
  { href: "/admin/stores", label: "Stores", icon: Store, exact: false },
  { href: "/admin/activity", label: "Activity", icon: History, exact: false }
];

function isActive(pathname: string, item: (typeof NAV)[number]) {
  if (item.exact) return pathname === item.href;
  // "New store" is a page of its own, not the list.
  if (item.href === "/admin/stores" && pathname === "/admin/stores/new") return false;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

const navLink = (active: boolean) =>
  cx(
    "flex min-h-11 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-semibold lg:min-h-0 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
    active
      ? "bg-emerald-50 text-[var(--emerald,#047857)]"
      : "text-slate-600 hover:bg-slate-100 hover:text-[var(--ink)]"
  );

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  async function signOut() {
    setSigningOut(true);
    try {
      await api.signOut();
    } catch {
      /* the cookie is cleared either way on the next request */
    }
    router.replace("/admin-gate");
    router.refresh();
  }

  const newStoreActive = pathname === "/admin/stores/new";

  return (
    <div className="flex min-h-screen bg-[var(--wash)] text-[var(--ink)]">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:shadow"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <Link href="/admin" className="flex h-14 items-center gap-2 border-b border-slate-100 px-4">
          <BrandLockup size={28} />
        </Link>
        <div className="px-4 pb-1 pt-4 text-[12.5px] font-semibold text-slate-500">Admin</div>
        <nav aria-label="Admin" className="flex-1 space-y-0.5 px-2">
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={navLink(active)}>
                <Icon className={cx("h-4 w-4", active ? "" : "text-[var(--emerald,#047857)]")} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-100 p-2">
          <button type="button" onClick={signOut} disabled={signingOut} className={cx(navLink(false), "w-full disabled:opacity-60")}>
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex h-14 items-center gap-2 px-3 md:gap-3 md:px-6">
            <button
              ref={menuButton}
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="admin-mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="rounded-md p-3 text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--blue)] md:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden /> : <MenuIcon className="h-5 w-5" aria-hidden />}
            </button>
            <Link href="/admin" className="flex h-11 items-center md:hidden" aria-label="StoreDesk admin home">
              <BrandLockup size={24} />
            </Link>
            <div className="hidden w-full max-w-sm md:block">
              <StoreSearch placeholder="Find a store" />
            </div>
            <Link
              href="/admin/stores/new"
              aria-current={newStoreActive ? "page" : undefined}
              className="ml-auto inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md border border-transparent bg-[var(--emerald,#047857)] px-3 text-sm lg:h-9 font-semibold text-white shadow-sm hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
            >
              <Plus className="h-4 w-4" aria-hidden />
              New store
            </Link>
          </div>
          {menuOpen ? (
            <div id="admin-mobile-menu" className="border-t border-slate-100 px-3 pb-3 pt-2 md:hidden">
              <div className="mb-2">
                <StoreSearch placeholder="Find a store" />
              </div>
              <nav aria-label="Admin" className="space-y-0.5">
                {NAV.map((item) => {
                  const active = isActive(pathname, item);
                  const Icon = item.icon;
                  return (
                    <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={navLink(active)}>
                      <Icon className="h-4 w-4" aria-hidden />
                      {item.label}
                    </Link>
                  );
                })}
                <button type="button" onClick={signOut} disabled={signingOut} className={cx(navLink(false), "w-full disabled:opacity-60")}>
                  <LogOut className="h-4 w-4" aria-hidden />
                  Sign out
                </button>
              </nav>
            </div>
          ) : null}
        </header>
        <main id="admin-main" className="flex-1 px-4 py-5 md:px-8 md:py-6">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
