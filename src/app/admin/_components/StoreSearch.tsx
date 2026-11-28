"use client";

import { storeTitle } from "../_lib/display";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { api, type Store } from "../_lib/api";
import { storeMatches } from "../_lib/attention";
import { storeHref } from "../_lib/store-tabs";
import { cx } from "./ui";
import { StoreLicenseChip } from "./status";

/**
 * Find a store and open it: by its name, number, address or contact e-mail. A combobox, so arrow
 * keys move through the matches and Enter opens one. The list of stores loads on first focus.
 */
export function StoreSearch({
  size = "md",
  placeholder = "Find a store",
  autoFocus = false
}: {
  size?: "md" | "lg";
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [stores, setStores] = useState<Store[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setQuery("");
  }, [pathname]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  async function ensureLoaded() {
    if (stores) return;
    setFailed(false);
    try {
      const data = await api.listAllStores();
      setStores(data.stores ?? []);
    } catch {
      setFailed(true);
    }
  }

  const results = useMemo(() => {
    if (!query.trim() || !stores) return [];
    return stores.filter((s) => storeMatches(s, query)).slice(0, 8);
  }, [stores, query]);

  function go(store: Store) {
    setOpen(false);
    setQuery("");
    router.push(storeHref(store.storeId));
  }

  const showList = open && query.trim().length > 0;
  const large = size === "lg";

  return (
    <div ref={boxRef} className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        {placeholder}
      </label>
      <Search
        className={cx(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-[var(--emerald,#047857)]",
          large ? "left-3.5 h-5 w-5" : "left-2.5 h-4 w-4"
        )}
        aria-hidden
      />
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        value={query}
        onFocus={() => {
          void ensureLoaded();
          setOpen(true);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            go(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={cx(
          "w-full rounded-md border border-slate-300 text-[var(--ink)] placeholder:text-slate-500 focus:border-[var(--blue)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--blue)]/25",
          large ? "h-12 bg-white pl-11 pr-3 text-base shadow-[var(--shadow-card)]" : "h-11 bg-slate-50 pl-8 pr-3 text-base lg:h-9 lg:text-sm"
        )}
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Stores"
          className="absolute right-0 top-full z-30 mt-1 max-h-80 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          {failed ? (
            <li className="flex items-center justify-between gap-2 px-3 py-2 text-sm text-red-700">
              Couldn&apos;t load the stores.
              <button type="button" className="font-semibold text-[var(--blue-ink)] hover:underline" onMouseDown={(e) => { e.preventDefault(); void ensureLoaded(); }}>
                Try again
              </button>
            </li>
          ) : !stores ? (
            <li className="px-3 py-2 text-sm text-slate-500">Loading…</li>
          ) : results.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">No store matches “{query.trim()}”.</li>
          ) : (
            results.map((store, i) => (
              <li
                key={store.storeId}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(store);
                }}
                className={cx("flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm", i === active ? "bg-[var(--blue-tint)]" : "")}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {storeTitle(store)}
                  </span>
                  {store.address ? <span className="block truncate text-[12px] text-slate-500">{store.address}</span> : null}
                </span>
                <StoreLicenseChip license={store.license} />
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
