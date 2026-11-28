/**
 * The sum StoreDesk does on every item, as the Backoffice "Try it" window shows it: the unit cost of
 * each supplier (case cost over pack), cheapest first, and the shelf price minus the cheapest unit
 * cost. Pure, so the window and the test share it. Every item and supplier here is a sample.
 */

export type Vendor = { name: string; caseCost: number; pack: number };
export type Item = { upc: string; name: string; shelf: number; vendors: Vendor[] };
export type Status = "healthy" | "thin" | "losing";

export const SAMPLE_ITEMS: Item[] = [
  {
    upc: "012345000120",
    name: "Cola, 20 oz bottle",
    shelf: 2.49,
    vendors: [
      { name: "Wholesaler A", caseCost: 27.36, pack: 24 },
      { name: "Distributor B", caseCost: 28.8, pack: 24 },
      { name: "Cash and carry", caseCost: 15.48, pack: 12 }
    ]
  },
  {
    upc: "012345000884",
    name: "Energy drink, 8.4 oz",
    shelf: 3.29,
    vendors: [
      { name: "Distributor B", caseCost: 45.12, pack: 24 },
      { name: "Wholesaler A", caseCost: 46.8, pack: 24 },
      { name: "Cash and carry", caseCost: 23.1, pack: 12 }
    ]
  },
  {
    upc: "012345002250",
    name: "Tortilla chips, 9.25 oz",
    shelf: 5.79,
    vendors: [
      { name: "Distributor B", caseCost: 40.8, pack: 12 },
      { name: "Wholesaler A", caseCost: 42.0, pack: 12 }
    ]
  },
  {
    upc: "012345003051",
    name: "Ground coffee, 30.5 oz",
    shelf: 14.99,
    vendors: [
      { name: "Cash and carry", caseCost: 63.0, pack: 6 },
      { name: "Wholesaler A", caseCost: 65.4, pack: 6 }
    ]
  }
];

/** Each supplier with its unit cost, cheapest first. */
export function rankVendors(item: Item) {
  return item.vendors.map((v) => ({ ...v, unit: v.caseCost / v.pack })).sort((a, b) => a.unit - b.unit);
}

/** Shelf price against the cheapest unit cost: the profit on one, the margin and its status. */
export function marginFor(item: Item, price: number) {
  const best = rankVendors(item)[0];
  const profit = price - best.unit;
  const pct = price > 0 ? (profit / price) * 100 : 0;
  const status: Status = profit < 0 ? "losing" : pct < 20 ? "thin" : "healthy";
  return { best, profit, pct, status };
}

export const money = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;
