"use client";

import { useId, useMemo, useState } from "react";
import { Minus, Plus, Search } from "lucide-react";
import { SAMPLE_ITEMS, marginFor, money, rankVendors, type Status } from "./margin";

/**
 * "Try it": a piece of StoreDesk Desktop (Backoffice page), not a web form. The light app look: a window on the wash,
 * the screen's header row ("Cost Analysis · item" with the UPC in monospace), the item list with a
 * search box, the supplier table (Vendor · Case cost · Pack · Unit cost, cheapest first), and a
 * summary card with the shelf price (stepper and slider), the margin in a large tile and a status
 * chip in the app's colours. At 375 the items are a row of chips above the table and the summary.
 * Sample items only, and it says so.
 */

const STATUS: Record<Status, { label: string; chip: string }> = {
  healthy: { label: "Healthy", chip: "bg-[var(--emerald-tint)] text-[var(--emerald-ink)]" },
  thin: { label: "Thin", chip: "bg-[#fff1db] text-[#8a4b06]" },
  losing: { label: "Losing money", chip: "bg-[#fee4e2] text-[#b42318]" }
};

const STEP = 0.1;

export function MarginChecker() {
  const [itemIndex, setItemIndex] = useState(0);
  const [query, setQuery] = useState("");
  const item = SAMPLE_ITEMS[itemIndex];
  const [price, setPrice] = useState(item.shelf);
  const ids = { search: useId(), price: useId(), table: useId() };

  const vendors = useMemo(() => rankVendors(item), [item]);
  const { best, profit, pct, status } = marginFor(item, price);
  const changed = Math.abs(price - item.shelf) > 0.001;
  const min = Math.max(0.25, Math.floor(best.unit * 0.8 * 100) / 100);
  const max = Math.ceil(item.shelf * 1.6 * 4) / 4;
  const clamp = (n: number) => Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;

  const shown = SAMPLE_ITEMS.map((it, index) => ({ it, index })).filter(
    ({ it }) => !query.trim() || `${it.name} ${it.upc}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  function pick(index: number) {
    setItemIndex(index);
    setPrice(SAMPLE_ITEMS[index].shelf);
  }

  return (
    <div>
      <div className="sd-window !rounded-[16px]">
        <div className="sd-window-bar" aria-hidden>
          <span />
          <span />
          <span />
        </div>

        {/* The screen's header row, as StoreDesk Desktop draws it. */}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-[var(--line)] px-5 py-4">
          <p className="text-[18px] font-extrabold tracking-[-0.01em]">
            Cost Analysis <span className="text-[var(--muted)]">·</span> {item.name}
          </p>
          <p className="font-mono text-[13px] text-[var(--muted)]">UPC {item.upc}</p>
        </div>

        <div className="grid grid-cols-1 gap-0 bg-[var(--wash)] lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_270px]">
          {/* On a phone: the sample items as one row of chips. */}
          <div className="min-w-0 border-b border-[var(--line)] bg-white py-3 lg:hidden">
            <ul className="flex snap-x gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Sample items">
              {SAMPLE_ITEMS.map((it, index) => {
                const on = index === itemIndex;
                return (
                  <li key={it.upc} className="shrink-0 snap-start">
                    <button
                      type="button"
                      onClick={() => pick(index)}
                      aria-pressed={on}
                      className={`min-h-11 whitespace-nowrap rounded-full border px-4 text-[15px] font-semibold ${
                        on ? "border-[var(--emerald)] bg-[var(--emerald-tint)] text-[var(--emerald-ink)]" : "border-[var(--line-strong)] bg-white"
                      }`}
                    >
                      {it.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* From lg: the item list with its search box, as the app draws it. */}
          <div className="hidden border-r border-[var(--line)] bg-white p-4 lg:block">
            <label htmlFor={ids.search} className="sr-only">
              Search items
            </label>
            <div className="flex h-11 items-center gap-2 rounded-[10px] border border-[var(--line-strong)] bg-white px-3 focus-within:border-[var(--blue)]">
              <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden />
              <input
                id={ids.search}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search items"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none"
              />
            </div>
            <ul className="mt-3 space-y-1" aria-label="Sample items">
              {shown.map(({ it, index }) => {
                const on = index === itemIndex;
                return (
                  <li key={it.upc}>
                    <button
                      type="button"
                      onClick={() => pick(index)}
                      aria-current={on ? "true" : undefined}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-[10px] px-3 py-2 text-left transition-colors ${
                        on ? "bg-[var(--emerald-tint)]" : "hover:bg-[var(--wash)]"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className={`block truncate text-[15px] font-semibold ${on ? "text-[var(--emerald-ink)]" : ""}`}>{it.name}</span>
                        <span className="block font-mono text-[12px] text-[var(--muted)]">{it.upc}</span>
                      </span>
                      <span className="sd-num shrink-0 text-[15px] font-bold">{money(it.shelf)}</span>
                    </button>
                  </li>
                );
              })}
              {shown.length === 0 ? <li className="px-2.5 py-3 text-[15px] text-[var(--muted)]">No sample item matches.</li> : null}
            </ul>
          </div>

          {/* The supplier table. */}
          <div className="min-w-0 p-4">
            <div className="overflow-x-auto rounded-[12px] border border-[var(--line)] bg-white">
              <table className="w-full text-left text-[14px]" aria-describedby={ids.table}>
                <caption id={ids.table} className="sr-only">
                  What each supplier charges for {item.name}, cheapest first
                </caption>
                <thead className="border-b border-[var(--line)] bg-[#f7f9fb] text-[13px] text-[var(--muted)]">
                  <tr>
                    <th scope="col" className="px-2.5 py-2.5 font-semibold">Vendor</th>
                    <th scope="col" className="px-2.5 py-2.5 text-right font-semibold">Case cost</th>
                    <th scope="col" className="hidden px-2.5 py-2.5 text-right font-semibold sm:table-cell">Pack</th>
                    <th scope="col" className="px-2.5 py-2.5 text-right font-semibold">Unit cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {vendors.map((v, i) => (
                    <tr key={`${item.upc}-${v.name}`} className={i === 0 ? "bg-[var(--emerald-tint)]/40" : ""}>
                      <th scope="row" className="px-2.5 py-3 font-semibold">
                        <span className="flex flex-wrap items-center gap-1.5">
                          {v.name}
                          {i === 0 ? (
                            <span className="rounded-full bg-[var(--emerald-tint)] px-2 py-0.5 text-[12px] font-bold text-[var(--emerald-ink)]">
                              Cheapest
                            </span>
                          ) : null}
                        </span>
                      </th>
                      <td className="sd-num px-2.5 py-3 text-right">
                        {money(v.caseCost)}
                        {/* On a phone the pack sits under the case cost, so all four fit. */}
                        <span className="block text-[12px] text-[var(--muted)] sm:hidden">pack of {v.pack}</span>
                      </td>
                      <td className="sd-num hidden px-2.5 py-3 text-right sm:table-cell">{v.pack}</td>
                      <td className={`sd-num px-2.5 py-3 text-right font-bold ${i === 0 ? "text-[var(--emerald-ink)]" : ""}`}>{money(v.unit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* The summary card. */}
          <div className="min-w-0 p-4 pt-0 lg:col-start-2 xl:col-start-auto xl:pl-0 xl:pt-4">
            <div className="rounded-[12px] border border-[var(--line)] bg-white p-4">
              <label htmlFor={ids.price} className="text-[13px] font-semibold text-[var(--muted)]">
                Shelf price
              </label>
              <div className="mt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPrice((p) => clamp(p - STEP))}
                  aria-label="Lower the price by 10 cents"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-strong)] hover:border-[var(--emerald)]"
                >
                  <Minus className="h-4 w-4" aria-hidden />
                </button>
                <output htmlFor={ids.price} className="sd-num min-w-0 flex-1 text-center text-[30px] font-extrabold tracking-[-0.01em]" aria-live="polite">
                  {money(price)}
                </output>
                <button
                  type="button"
                  onClick={() => setPrice((p) => clamp(p + STEP))}
                  aria-label="Raise the price by 10 cents"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-strong)] hover:border-[var(--emerald)]"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <input
                id={ids.price}
                type="range"
                min={min}
                max={max}
                step={0.01}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                aria-valuetext={`${money(price)}, margin ${pct.toFixed(1)} percent, ${STATUS[status].label}`}
                className="mt-2 h-11 w-full accent-[var(--emerald)]"
              />

              <div className="mt-2 rounded-[10px] bg-[var(--wash)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--muted)]">Margin</p>
                  <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${STATUS[status].chip}`}>{STATUS[status].label}</span>
                </div>
                <p className={`sd-num mt-1 text-[40px] font-extrabold leading-none tracking-[-0.01em] ${status === "losing" ? "text-[#b42318]" : "text-[var(--emerald-ink)]"}`}>
                  {pct.toFixed(1)}%
                </p>
                <p className="mt-2 text-[15px] text-[var(--muted)]">
                  <span className={`sd-num font-bold ${profit < 0 ? "text-[#b42318]" : "text-[var(--emerald-ink)]"}`}>{money(profit)}</span> a unit
                </p>
              </div>

              {changed ? (
                <button
                  type="button"
                  onClick={() => setPrice(item.shelf)}
                  className="mt-3 inline-flex min-h-11 items-center text-[14px] font-bold text-[var(--blue-ink)] hover:underline"
                >
                  Back to the register price, {money(item.shelf)}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <p className="mt-4 text-[14px] text-[var(--muted)]">Sample items.</p>
    </div>
  );
}
