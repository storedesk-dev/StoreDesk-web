import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { APP_STORE, ASK_US, CONTACT, CONTACT_EMAIL, DOCS, GET_STOREDESK, NAV, PACKAGES, PLAY_STORE_URL, SITE, portalUrl, telHref } from "@/lib/site";
import { SAMPLE_ITEMS, marginFor, rankVendors } from "@/app/product/margin";
import { pickPlatform } from "@/components/platform";
import { PRODUCT_FAQ } from "@/lib/faq";

/**
 * The 2026-11 site structure (docs/design/site-redesign-2026-11.md, "The chosen structure"):
 * Backoffice, Lottery and About us in the header, Guide and one Get StoreDesk install button, and the pages that were
 * folded in redirecting to the section that replaced them.
 */

const ROOT = process.cwd();
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

/** The public pages and components, as copy-accuracy.test.ts reads them. */
function publicFiles(dir: string): string[] {
  const skip = ["src/app/admin", "src/app/admin-gate", "src/app/api", "src/app/portal"];
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const full = join(dir, name).split("\\").join("/");
    if (skip.some((s) => full.startsWith(s))) return [];
    if (statSync(join(ROOT, full)).isDirectory()) return publicFiles(full);
    return /\.tsx?$/.test(name) ? [full] : [];
  });
}
const FILES = [...publicFiles("src/app"), ...publicFiles("src/components"), "src/lib/site.ts", "src/lib/faq.ts"];

const MOVED = {
  "/contact": "/about#contact",
  "/product/desktop": "/product#desktop",
  "/product/mobile": "/product#mobile",
  "/product/service": "/product#where-it-runs",
  "/how-it-works": "/product#where-it-runs"
} as const;

describe("the header", () => {
  it("has Backoffice, Lottery, About us and Guide, then a blue Download and Sign in to the portal", () => {
    expect(NAV.map((item) => [item.label, item.href])).toEqual([
      ["Backoffice", "/product"],
      ["Lottery", "/product/lottery"],
      ["About us", "/about"]
    ]);
    const header = read("src/components/SiteHeader.tsx");
    expect(header).toMatch(/href=\{DOCS\.home\}[\s\S]{0,120}Guide[\s\S]{0,80}ArrowUpRight/);
    // Download outlined blue, Sign in filled emerald, both 40px.
    expect(header).toMatch(/const downloadButton = `[^`]*h-10[^`]*border-\[1\.5px\] border-\[#1a63f4\][^`]*text-\[#1a63f4\]/);
    expect(header).toMatch(/const signInButton = `[^`]*h-10[^`]*bg-\[linear-gradient\(135deg,#047857,#0f766e\)\][^`]*text-white/);
    expect(header).toMatch(/href=\{DOWNLOAD\.href\}/);
    expect(header).toMatch(/href=\{PORTAL_URL\}[\s\S]{0,400}<LogIn/);
    expect(header).toMatch(/aria-label="Download StoreDesk"/);
    expect(header).toMatch(/aria-label="Sign in to the StoreDesk portal"/);
    expect(header).not.toMatch(/GET_STOREDESK/);
    // The page-level button is Download too (heroes and closing bands).
    expect(GET_STOREDESK).toEqual({ href: "/download", label: "Download" });
  });

  it("points Sign in at the portal: the env override, else production or the local portal host", () => {
    expect(portalUrl({ NEXT_PUBLIC_PORTAL_URL: "https://example.test" })).toBe("https://example.test");
    expect(portalUrl({ NODE_ENV: "production" })).toBe("https://portal.storedesk.net");
    expect(portalUrl({ NODE_ENV: "development" })).toBe("http://portal.localhost:3000");
    expect(read("src/components/SiteFooter.tsx")).toMatch(/href: PORTAL_URL, label: "Sign in"/);
  });

  it("keeps contact one step away: About us, and the footer's Have a question? card", () => {
    expect(ASK_US).toEqual({ href: "/about#contact", label: "Ask us" });
    expect(read("src/app/about/page.tsx")).toMatch(/id="contact"/);
    const footer = read("src/components/SiteFooter.tsx");
    expect(footer).toMatch(/Have a question\?/);
    expect(footer).toMatch(/Ask about pricing, setup or your register\./);
    expect(footer).toMatch(/<CopyText value=\{CONTACT_EMAIL\}/);
    expect(footer).not.toMatch(/label: "Contact"/);
    expect(footer).toMatch(/Back to top/);
    expect(footer).toMatch(/className="sd-footer/);
  });

  it("shows the original lockup in the footer, eagerly, on a white chip", () => {
    const footer = read("src/components/SiteFooter.tsx");
    expect(footer).toMatch(/className="flex items-center rounded-\[var\(--radius-sm\)\] bg-white px-3 py-2"/);
    expect(footer).toMatch(/src="\/brand\/logo-lockup-horizontal\.png"[\s\S]{0,120}loading="eager"/);
    expect(footer).toMatch(/Have a question\?/);
  });

  it("uses the original brand lockup in the header, linked home", () => {
    const header = read("src/components/SiteHeader.tsx");
    expect(header).toMatch(/src="\/brand\/logo-lockup-horizontal\.png"[\s\S]{0,160}className="h-\[28px\] w-auto max-w-none md:h-\[30px\]"/);
    expect(header).toMatch(/aria-label=\{`\$\{SITE\.name\} home`\}/);
    expect(header).toMatch(/className="sd-skip-link/);
    // A floating glass pill in a fixed-height shell that cross-fades into a full-width solid bar on scroll; the row never changes size.
    expect(header).toMatch(/sticky top-0 z-50 h-\[var\(--header-h\)\]/);
    expect(header).toMatch(/sd-glass-bar pointer-events-none absolute inset-0 -z-10 rounded-2xl border border-white\/70/);
    expect(header).toMatch(/sd-header-solid pointer-events-none absolute inset-0 border-b border-\[var\(--line\)\] bg-white/);
    expect(header).toMatch(/className="grid h-16 grid-cols/);
    expect(header).not.toMatch(/"h-14"|transition-\[height\]/);
    expect(read("src/app/globals.css")).toMatch(/\.sd-glass-bar \{\s*background: rgba\(255, 255, 255, 0\.6\);/);
  });

  it("has three plain links, no flyout", () => {
    const header = read("src/components/SiteHeader.tsx");
    expect(header).not.toMatch(/flyout/i);
    expect(header).not.toMatch(/onMouseEnter/);
  });

  it("has a footer of Product, Help and Company, with no tagline or version line", () => {
    const footer = read("src/components/SiteFooter.tsx");
    expect([...footer.matchAll(/title: "([^"]+)"/g)].map((m) => m[1])).toEqual(["Product", "Help", "Company"]);
    expect(footer).not.toMatch(/SITE\.tagline|CurrentVersion|How it works|Release notes/);
  });

  it("opens a phone sheet that locks the page, traps focus and closes on Escape and navigation", () => {
    const header = read("src/components/SiteHeader.tsx");
    expect(header).toMatch(/classList\.add\("sd-lock"\)/);
    expect(header).toMatch(/function trapFocus/);
    expect(header).toMatch(/event\.key !== "Escape"/);
    expect(header).toMatch(/useEffect\(\(\) => setMenuOpen\(false\), \[pathname\]\)/);
    expect(read("src/app/globals.css")).toMatch(/html\.sd-lock/);
  });

  it("puts everything in the menu below md: the bar is the mark and the menu button", () => {
    const header = read("src/components/SiteHeader.tsx");
    // Download: labelled from md, a 36px icon button on a phone.
    expect(header).toMatch(/className=\{`\$\{downloadButton\} px-3\.5 lg:px-4 max-md:!h-9 max-md:w-9 max-md:px-0`\}[\s\S]{0,160}max-md:hidden">\s*Download/);
    // Sign in stays in the bar on a phone, compact, icon only below 340px.
    expect(header).toMatch(/className=\{`\$\{signInButton\} px-3\.5 lg:px-4 max-md:!h-9 max-md:px-3 max-\[339px\]:w-9 max-\[339px\]:px-0`\}/);
    const sheet = header.slice(header.indexOf('id="mobile-menu"'));
    // The menu: a compact panel under the bar (no bottom edge) over a blurred, dimmed backdrop that closes it;
    // the pages, Guide, then a full-width Download. Sign in is in the bar. No staff path.
    expect(header).toMatch(/onClick=\{\(\) => setMenuOpen\(false\)\}\s*className="sd-menu-backdrop pointer-events-auto fixed inset-0 -z-10 bg-black\/20 backdrop-blur-sm md:hidden"/);
    expect(sheet).toMatch(/NAV\.map[\s\S]*href=\{DOCS\.home\}[\s\S]*href=\{DOWNLOAD\.href\}/);
    expect(sheet).toMatch(/\$\{downloadButton\} !h-12 w-full[\s\S]{0,120}Download/);
    expect(sheet).not.toMatch(/PORTAL_URL|STAFF_HELP|bottom-3/);
    expect(header).not.toMatch(/STAFF_HELP|I work at a store/);
    // No second row of links in the bar.
    expect(header.match(/aria-label="Main"/g)?.length).toBe(2);
    // The sheet closes when the path changes, or on a link to the page already open.
    expect(sheet).not.toMatch(/onClick=\{close\}|onPointerDown|onMouseDown|onTouchStart/);
    expect(header).toMatch(/const closeIfHere = \(href: string\) => \(\) => \{\s*if \(href\.split\("#"\)\[0\] === pathname\) setMenuOpen\(false\);/);
    expect(header.match(/className="[^"]*\bfixed\b/g)?.length).toBe(2);
    expect(sheet).toMatch(/pointer-events-auto fixed inset-x-3/);
    expect(header).toMatch(/aria-label=\{menuOpen \? "Close menu" : "Open menu"\}/);
    expect(read("src/app/globals.css")).not.toMatch(/--header-h: 123px;/);
  });
});

describe("StoreDesk Service", () => {
  // Customers install StoreDesk Desktop; its installer brings the Service. No customer page names it.
  const LEGAL = ["src/app/privacy/", "src/app/terms/", "src/app/delete-account/"];
  it("is not named on a public page", () => {
    const offenders = FILES.filter((file) => !LEGAL.some((legal) => file.startsWith(legal))).filter((file) =>
      /StoreDesk Service/.test(read(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""))
    );
    expect(offenders).toEqual([]);
  });

  it("keeps the old #desktop, #mobile, #where-it-runs and #service anchors, on the tabs section", () => {
    const product = read("src/app/product/page.tsx");
    for (const id of ["desktop", "mobile", "where-it-runs", "service"]) expect(product).toMatch(new RegExp(`<span id="${id}"`));
    expect(product).not.toMatch(/OutageSimulator|How it works"|Good to know/);
  });
});

describe("the Try it window", () => {
  it("does the sum: cheapest unit cost first, margin and status", () => {
    const cola = SAMPLE_ITEMS[0];
    expect(rankVendors(cola).map((v) => v.name)).toEqual(["Wholesaler A", "Distributor B", "Cash and carry"]);
    const at = marginFor(cola, 2.49);
    expect(at.best.unit).toBeCloseTo(1.14, 2);
    expect(at.profit).toBeCloseTo(1.35, 2);
    expect(at.status).toBe("healthy");
    expect(marginFor(cola, 1.3).status).toBe("thin");
    expect(marginFor(cola, 1.0).status).toBe("losing");
  });

  it("has the app's header row, a supplier table and one quiet footnote", () => {
    const window = read("src/app/product/MarginChecker.tsx");
    expect(window).toMatch(/Cost Analysis/);
    expect(window).toMatch(/<th scope="col"[^>]*>Unit cost</);
    expect(window).toMatch(/>Sample items\.</);
  });
});

describe("the pages, trimmed", () => {
  it("Home: the hero (Apply for a licence first), the Backoffice page carousel, and one Get the apps section", () => {
    const home = read("src/app/page.tsx");
    expect(home).toMatch(/<SlashHero\s+title="Your price book and sales\."/);
    // The hero's main button is Apply for a licence (filled); no Download here (the header has it).
    expect(home).toMatch(/<a href=\{LICENCE_URL\} className=\{primaryButton\}>[\s\S]{0,120}Apply for a licence/);
    expect(home).not.toMatch(/GET_STOREDESK|Your data stays on your PC\. Works offline\./);
    expect(home).toMatch(/<WorksWithRow/);
    expect(home).toMatch(/<PageCarousel \/>/);
    // One Get the apps section: Desktop (the white Windows button) and Mobile; no separate download band.
    const cards = home.slice(home.indexOf("const DESKTOP_CARD"), home.indexOf("export default"));
    expect([...cards.matchAll(/title="([^"]+)"/g)].map((m) => m[1])).toEqual(["Desktop", "Mobile"]);
    const apps = home.slice(home.indexOf('id="apps-heading"'));
    // Stacking on a phone, side by side from md: the same two cards.
    expect(apps).toMatch(/<div className="mt-7 md:hidden">\s*<StackCards[\s\S]*?\{DESKTOP_CARD\}\s*\{MOBILE_CARD\}\s*<\/StackCards>/);
    expect(apps).toMatch(/<div data-reveal="group" className="mt-9 hidden md:block">\s*<CardCarousel[\s\S]*?\{DESKTOP_CARD\}\s*\{MOBILE_CARD\}/);
    expect(cards).toMatch(/<WindowsButton href="\/download#desktop" label="Set up StoreDesk Desktop" size="full" \/>/);
    expect(cards).toMatch(/<MobileActions \/>/);
    expect(home).not.toMatch(/Ready\? Download StoreDesk|ready-heading|index=\{|desktop-dashboard|FeatureRows|sd-hero-deep/);
  });

  it("draws the floating card from a real screen's labels, and shows only logos we may use", () => {
    const cards = read("src/components/FloatCards.tsx");
    for (const label of ["Price sent", "Coca-Cola 12 pk", "$12.99", "On the register"]) expect(cards).toMatch(label);
    expect(cards).toMatch(/aria-hidden/);
    const bands = read("src/components/MarketingBands.tsx").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(bands).toMatch(/<VerifoneBadge /);
    expect(bands).not.toMatch(/Gilbarco|Shell|Citgo|Marathon|testimonial|customers/i);
    expect(read("src/components/GeorgiaLotteryBadge.tsx")).toMatch(/alt="Georgia Lottery"[\s\S]{0,80}h-8 w-auto shrink-0 object-contain/);
  });

  it("no section carries an eyebrow, and no page shows a breadcrumb row", () => {
    for (const file of ["src/app/page.tsx", "src/app/product/page.tsx", "src/app/product/lottery/page.tsx", "src/app/about/page.tsx", "src/app/download/page.tsx"]) {
      expect(read(file), file).not.toMatch(/eyebrow/);
    }
    expect(read("src/components/PageHero.tsx")).not.toMatch(/aria-label="Breadcrumb"/);
  });

  it("Backoffice: the price book, then sales reports, then Try it, packages and the questions", () => {
    const product = read("src/app/product/page.tsx");
    const order = ['id="price-book"', 'id="reports"', 'id="margin"', 'id="packages"', 'id="questions"'].map((id) => product.indexOf(id));
    expect(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1]))).toBe(true);
    expect(product).toMatch(/stage="emerald"/);
    expect(product).toMatch(/<VerifoneBadge \/>/);
    expect(product).not.toMatch(/More on this|Questions first|Want to talk first|For now, change fuel prices|FeatureRows|JobTabs/);
  });

  it("Lottery: the drawer, the two real flags, two packages", () => {
    const lottery = read("src/app/product/lottery/page.tsx");
    expect(lottery).toMatch(/title="Know what the drawer owes\."/);
    expect(lottery).toMatch(/lede="Scan the rack\. See what sold\. No POS needed\."/);
    expect(lottery).toMatch(/Your lottery PC and a barcode scanner\./);
    expect(lottery).toMatch(/"The scans do the counting\.",\n\s+"Enter the sales and cashes from the lottery terminal\u2019s close, then close the shift\."/);
    expect(lottery).not.toMatch(/Type three numbers/);
    // Only the two labels the lottery app really shows (Reports.tsx "counts differ", CloseMap.tsx "Needs a look").
    expect(lottery).toMatch(/flagged 'counts differ'/);
    expect(lottery).toMatch(/marked 'needs a look'/);
    expect(lottery).toMatch(/<Packages only=\{\["lottery", "backoffice-lottery"\]\} \/>/);
    // The one line on what it sends sits in the hero, above the first section.
    expect(lottery.indexOf("Sends each day&rsquo;s lottery total to StoreDesk. Nothing else.")).toBeLessThan(lottery.indexOf('<Section id="packs"'));
    expect(lottery).not.toMatch(/Good to know|On its own, or with StoreDesk/);
  });

  it("About: a short centred hero, the story with the pipeline, plans, straight answers and the two-column composer", () => {
    const about = read("src/app/about/page.tsx");
    // A compact band on the shared mesh (not the full-screen SlashHero): the story follows right below.
    expect(about).toMatch(/<section aria-labelledby="about-title" className="sd-hero-blend overflow-hidden">/);
    expect(about).not.toMatch(/<SlashHero|md:min-h-\[calc\(100svh/);
    expect(about).toMatch(/text-\[clamp\(2rem,1\.4rem\+2vw,3rem\)\]/);
    expect(about).toMatch(/We build the software behind your back office\./);
    expect(about).toMatch(/We built StoreDesk to end the retyping: register reports on paper, numbers copied into Google Sheets, costs on invoices\./);
    expect(about).toMatch(/href="#contact" className=\{primaryButton\}>\s*Contact us/);
    // The hero doesn't name the studio; the metadata may, for search results.
    expect(about.slice(about.indexOf("export default"))).not.toMatch(/Visit True \|\| False|StoreDesk is made by True/);
    // No studio card and no "Made by" tag in the hero (owner, 2026-11-27): the story and the footer name the studio.
    expect(about).not.toMatch(/Software studio, small team|STUDIO_FACTS/);
    expect(about).not.toMatch(/Made by/);
    // The story carries the studio's animated lockup, with the still one under reduced motion.
    expect(about).toMatch(/<source media="\(prefers-reduced-motion: reduce\)" srcSet="\/brand\/trueorfalse\/logo-horizontal-light\.svg" \/>/);
    expect(about).toMatch(/src="\/brand\/trueorfalse\/lockup-reveal\.svg"\s+alt="True \|\| False"/);
    expect(read("src/components/SiteFooter.tsx")).toMatch(/Made by[\s\S]{0,200}logo-horizontal-dark\.svg" alt="True \|\| False"/);
    expect(about).toMatch(/logo-horizontal-light\.svg/);
    // No screenshots in the About hero.
    expect(about).not.toMatch(/aside=\{/);
    expect(about).not.toMatch(/kicker=|desktop-reports-20261127|read straight from the register, no retyping/);
    expect(about).toMatch(/I&rsquo;m a software engineer\. A few friends and I started True \|\| False/);
    expect(about).not.toMatch(/master&rsquo;s degree|Four rules|Or write to us|STAFF_HELP|Not here yet|CopyEmail|The guide may answer it faster|sd-hero-soft/);
    expect(about).toMatch(/<Pipeline \/>/);
    expect(about).toMatch(/\{ icon: Ticket, label: "Lottery tracking app" \}/);
    expect(about).toMatch(/Before: typed in by hand\. After: read straight from the register\./);
    expect(about).toMatch(/title="Where we're going"/);
    expect(about).toMatch(/Plans, not promises\. We&rsquo;ll say when each one is ready\./);
    expect(about).toMatch(/title="Straight answers" tone="emerald"/);
    expect(about).toMatch(/border-t-\[3px\] border-t-\[var\(--emerald\)\]/);
    expect(about).toMatch(/Costs are entered by UPC for now\./);
    expect(about).toMatch(/\{CONTACT\.founderName \? \(/);
    expect(about).toMatch(/<Composer \/>/);
    const composer = read("src/app/about/ContactClient.tsx");
    expect(composer).toMatch(/lg:grid-cols-\[minmax\(0,0\.9fr\)_minmax\(0,1\.1fr\)\]/);
    expect(composer).toMatch(/id="contact-heading"/);
    expect(composer).not.toMatch(/export function CopyEmail/);
    // Four topics; the guide link only on "Something isn't working".
    expect([...composer.matchAll(/label: "([^"]+)",\n\s+subject:/g)].map((m) => m[1])).toEqual([
      "Would it work for my store?",
      "Pricing",
      "Something isn't working",
      "Something else"
    ]);
    expect(composer.match(/guide: \{/g)?.length).toBe(1);
    expect(composer).not.toMatch(/I need a setup key|"Phone app"|label: "StoreDesk Lottery"|The register won't connect/);
  });
});

describe("Download", () => {
  it("is a journey: three downloads, what you need and five steps (no staff section; #staff lands on Mobile)", () => {
    const download = read("src/app/download/page.tsx");
    for (const id of ["download", "desktop", "mobile", "lottery", "lottery-only", "need", "before", "setup", "staff"]) {
      expect(download).toMatch(new RegExp(`id="${id}"`));
    }
    expect([...download.matchAll(/\{ icon: \w+, title: "([^"]+)"/g)].map((m) => m[1])).toEqual([
      "Download",
      "Install",
      "Enter the setup key",
      "Connect the register",
      "Add phones"
    ]);
    expect(download).toMatch(/<SignatureCard[\s\S]*<SignatureCard[\s\S]*<SignatureCard/);
    expect(download).toMatch(/<MobileActions \/>/);
    expect(download).toMatch(/id="mobile"[\s\S]{0,600}<span id="staff" aria-hidden \/>/);
    expect(download).not.toMatch(/I work at a store|STAFF_STEPS/);
    expect(download).toMatch(/file\?\.url \? \(/);
    expect(download).not.toMatch(/id="price"/);
  });

  it("leaves dialogs to the guide: one quiet line under Install, no SmartScreen frames", () => {
    const download = read("src/app/download/page.tsx");
    expect(download).toMatch(/Windows may ask before it runs\. See the install guide\./);
    expect(download).not.toMatch(/SmartScreen|Run anyway|Unknown publisher|After setup|desktop-dashboard/);
    expect(existsSync(join(ROOT, "src/app/download/SmartScreen.tsx"))).toBe(false);
  });

  it("draws only the two phone badges, as the official ones do", () => {
    const badges = read("src/components/StoreBadges.tsx");
    expect(badges).toMatch(/Get StoreDesk Mobile on Google Play/);
    expect(badges).toMatch(/Get StoreDesk Mobile on the App Store/);
    expect(badges).not.toMatch(/WindowsBadge/);
    // The Windows download is the white WindowsButton, the same height and radius as the store badges.
    expect(badges).toMatch(/export function WindowsButton[\s\S]*h-\[54px\][\s\S]*rounded-\[10px\][\s\S]*bg-white/);
    expect(badges).toMatch(/inline-flex h-\[54px\] w-\[190px\]/);
    const icons = read("src/components/BrandIcons.tsx");
    for (const colour of ["#4285F4", "#34A853", "#FBBC04", "#EA4335"]) expect(icons).toMatch(colour);
    for (const file of FILES) expect(read(file), file).not.toMatch(/<WindowsBadge/);
  });
});

describe("the pages that were folded in", () => {
  it("redirect permanently to the section that replaced them", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    for (const [source, destination] of Object.entries(MOVED)) {
      expect(redirects, source).toContainEqual({ source, destination, permanent: true });
    }
  });

  it("have no route file left behind", () => {
    for (const source of Object.keys(MOVED)) {
      expect(existsSync(join(ROOT, "src/app", source, "page.tsx")), `src/app${source}/page.tsx`).toBe(false);
    }
  });

  it("are not linked from any public page", () => {
    for (const file of FILES) {
      const text = read(file);
      for (const source of Object.keys(MOVED)) {
        // An href or a link target, quoted: "/contact" or `/contact`, but not "/about#contact".
        const pattern = new RegExp(`["'\`]${source.replace(/\//g, "\\/")}(#[^"'\`]*)?["'\`]`);
        expect(text, `${file} links to ${source}`).not.toMatch(pattern);
      }
    }
  });

  it("each land on an anchor that exists", () => {
    expect(read("src/app/about/page.tsx")).toMatch(/id="contact"/);
    const product = read("src/app/product/page.tsx");
    expect(product).toMatch(/id="desktop"/);
    expect(product).toMatch(/id="mobile"/);
    expect(product).toMatch(/id="where-it-runs"/);
    expect(read("src/app/download/page.tsx")).toMatch(/id="staff"/);
  });
});

describe("StoreDesk Mobile on iPhone", () => {
  it("is on the App Store, so no page says the iPhone app is coming", () => {
    const coming =
      /iPhone[^.\n]{0,60}(coming|soon|not (yet )?released|not here yet)|(coming|soon)[^.\n]{0,40}App Store|Until then, use the Android/i;
    const offenders = FILES.filter((file) => coming.test(read(file)));
    expect(offenders).toEqual([]);
    expect(read("src/app/about/page.tsx")).not.toMatch(/StoreDesk Mobile for iPhone/);
  });

  it("offers the App Store wherever Google Play is offered", () => {
    expect(APP_STORE).toBe("https://apps.apple.com/us/app/storedesk-mobile/id6835249805");
    for (const file of FILES.filter((f) => /PLAY_STORE_URL/.test(read(f)) && !f.endsWith("src/lib/site.ts"))) {
      expect(read(file), file).toMatch(/APP_STORE\b/);
    }
    expect(read("src/app/download/page.tsx")).toMatch(/<MobileActions \/>/);
    expect(PLAY_STORE_URL).toMatch(/^https:\/\/play\.google\.com\//);
  });
});

describe("StoreDesk Lottery, Georgia", () => {
  it("names Georgia plainly where Lottery appears, with the logo only in the hero's works-with row", () => {
    for (const file of ["src/app/product/lottery/page.tsx", "src/components/Packages.tsx", "src/app/download/page.tsx", "src/app/about/page.tsx"]) {
      expect(read(file), file).toMatch(/<GeorgiaLotteryBadge soon=\{false\} logoOnly \/>/);
    }
    expect(read("src/components/PageCarousel.tsx")).toMatch(/georgia-lottery-transparent\.png/);
    expect(PACKAGES.find((pack) => pack.id === "lottery")?.georgia).toBe(true);
    // The transparent logo (no white box) replaces "Georgia first." wherever Lottery appears.
    expect(read("src/components/GeorgiaLotteryBadge.tsx")).toMatch(/georgia-lottery-transparent\.png/);
    expect(read("src/components/GeorgiaLotteryBadge.tsx")).not.toMatch(/rounded-lg border border-\[var\(--line\)\] bg-white px-2 py-1/);
    for (const file of FILES) expect(read(file), file).not.toMatch(/>Georgia first\.</);
    expect(read("src/components/GeorgiaLotteryBadge.tsx")).toMatch(/permission/i);
  });
});

describe("the packages", () => {
  it("are a name, two or three bullets and a button, and say Backoffice", () => {
    expect(PACKAGES.map((pack) => pack.name)).toEqual(["Backoffice", "Backoffice + Lottery", "Lottery"]);
    for (const pack of PACKAGES) {
      expect(pack.points.length + (pack.georgia ? 1 : 0), pack.id).toBeGreaterThanOrEqual(2);
      expect(pack.points.length + (pack.georgia ? 1 : 0), pack.id).toBeLessThanOrEqual(3);
      expect(pack, pack.id).not.toHaveProperty("line");
      expect(pack, pack.id).not.toHaveProperty("includes");
    }
    const component = read("src/components/Packages.tsx");
    // A and B side by side, then the full set (A+B) as one full-width card with its button on the right.
    expect(component).toMatch(/grid items-stretch gap-5 md:grid-cols-2/);
    expect(component.indexOf("singles.map")).toBeLessThan(component.indexOf("{combo ? ("));
    expect(component).toMatch(/lg:flex-row lg:items-center/);
    // Lottery is coming soon: the Lottery and full-set cards say so and ask to be told; Backoffice keeps "Ask us".
    expect(component).toMatch(/const soon = \(id: PackageId\) => id !== "backoffice";/);
    expect(component).toMatch(/LOTTERY_SOON\.label : "Ask us"/);
    expect(component).toMatch(/<SoonChip \/>/);
    expect(component).not.toMatch(/padStart/);
    expect(component).toMatch(/contactMailto/);
    expect(component).not.toMatch(/\$\d|sd-icon-tile/);
  });
});

describe("the icons", () => {
  it("are app/ files only, so /favicon.ico and /icon.png do not clash with a public file", () => {
    for (const name of ["favicon.ico", "icon.png", "apple-icon.png"]) {
      expect(existsSync(join(ROOT, "src/app", name)), `src/app/${name}`).toBe(true);
      expect(existsSync(join(ROOT, "public", name)), `public/${name}`).toBe(false);
    }
  });
});

describe("sales tax", () => {
  /**
   * The apps no longer prepare a sales tax return, so no page offers one. The legal pages
   * (privacy, terms, delete-account) are left to the owner and are not checked here.
   */
  const LEGAL = ["src/app/privacy/", "src/app/terms/", "src/app/delete-account/"];
  it("is offered by no public page", () => {
    const offenders = FILES.filter((file) => !LEGAL.some((legal) => file.startsWith(legal))).filter((file) =>
      /sales[ -]tax|ST-3|tax center|salesTax/i.test(
        read(file)
          .replace(/does not prepare or file sales tax returns/g, "")
          // About may name it once, as a plan, inside its PLANS list.
          .replace(/const PLANS[\s\S]*?\/\* End of PLANS\. \*\//, "")
      )
    );
    expect(offenders).toEqual([]);
    expect(read("src/app/llms.txt/route.ts")).toMatch(/does not prepare or file sales tax returns/);
  });
});

describe("the register, on Backoffice", () => {
  it("is one line in the price book's grid, with one link to how sending works", () => {
    const product = read("src/app/product/page.tsx");
    expect(product).toMatch(/title: "Send to the register"/);
    expect(product).toMatch(/Off until you turn it on, and confirmed by a person\./);
    expect(product).toMatch(/href=\{DOCS\.registerChanges\}[\s\S]{0,80}How sending works/);
    expect(product).not.toMatch(/StoreDesk never|Changes a price on the register only when a person saves it/);
    expect(DOCS.registerChanges).toMatch(/\/t\/page\.registerChanges$/);
  });

  it("explains the price book and the reports in six checked lines each", () => {
    const product = read("src/app/product/page.tsx");
    const titles = (name: string) => {
      const block = product.slice(product.indexOf(`const ${name}`), product.indexOf("];", product.indexOf(`const ${name}`)));
      return [...block.matchAll(/title: "([^"]+)"/g)].map((m) => m[1]);
    };
    expect(titles("PRICE_BOOK")).toEqual(["Find any item", "Change prices", "Send to the register", "Supplier costs", "Margins", "Deals and Excel"]);
    expect(titles("REPORTS")).toEqual(["Today's sales", "Daily and monthly", "Transactions", "Analytics", "Fuel", "Print and Excel"]);
    // Deals are shown, not managed: they are still changed on the register itself.
    expect(product).toMatch(/See each deal and what it really makes\./);
    for (const id of ["price-book", "reports", "transactions", "analytics"]) expect(product).toMatch(new RegExp(`id="${id}"`));
  });

  it("shows four questions: register changes, offline, a day offline and cost", () => {
    expect(PRODUCT_FAQ.map((entry) => entry.question)).toEqual([
      "Does StoreDesk change prices on my register?",
      "Does it keep working when the internet goes down?",
      "What if the internet is down for a day?",
      "What does StoreDesk cost?"
    ]);
    expect(PRODUCT_FAQ[2].answer).toBe(
      "Everything on the store PC keeps working and nothing is lost. Phones away from the store need the internet; they catch up when it's back."
    );
  });
});

describe("the screenshots", () => {
  /** Captured in light mode by hand and dropped in under these names; referenced before they land. */
  const SUPPLIED = [
    "desktop-dashboard-20261127.png",
    "desktop-price-book-20261127.png",
    "desktop-cost-analysis-20261127.png",
    "desktop-register-changes-20261127.png",
    "desktop-fuel-20261127.png",
    "desktop-reports-20261127.png",
    "desktop-analytics-20261127.png",
    "desktop-transactions-20261127.png",
    "phone-dashboard-20261127.png",
    "phone-products-20261127.png",
    "phone-costs-20261127.png",
    "phone-reports-20261127.png",
    "phone-analytics-20261127.png",
    "phone-fuel-20261127.png",
    "phone-scan-20261127.png",
    "lottery-rack-20261127.png",
    "lottery-close-20261127.png",
    "lottery-reports-20261127.png",
    "lottery-packs-20261127.png"
  ];

  it("are files in public/screenshots or the agreed light captures", () => {
    for (const file of FILES) {
      for (const match of read(file).matchAll(/\/screenshots\/([\w.-]+)/g)) {
        const name = match[1];
        const there = existsSync(join(ROOT, "public/screenshots", name)) || SUPPLIED.includes(name);
        expect(there, `${file} shows /screenshots/${name}, which is neither in public nor an agreed capture`).toBe(true);
      }
    }
  });

  it("uses only the dated captures of 2026-11-27, so no cache serves an older picture", () => {
    for (const file of FILES) {
      for (const match of read(file).matchAll(/\/screenshots\/([\w.-]+)/g)) {
        expect(match[1], `${file}: ${match[1]}`).toMatch(/-20261127\.png$/);
      }
    }
  });

  it("uses no old capture", () => {
    for (const file of FILES) {
      expect(read(file), `${file} uses an old capture`).not.toMatch(/screenshots\/(phone-[\w-]+\.webp|mobile-app-\d\.jpeg)/);
    }
  });

  it("each carry alt text", () => {
    for (const file of FILES) {
      // A Screenshot or PhoneShot with an empty alt would hide the product from a screen reader.
      expect(read(file), `${file} has a screenshot with empty alt text`).not.toMatch(/<(Screenshot|PhoneShot)[^>]*alt=""/);
    }
  });
});

describe("contact and price", () => {
  it("keeps every CONTACT field null until the owner sets it, and falls back to the site email", () => {
    for (const [key, value] of Object.entries(CONTACT)) expect(value, key).toBeNull();
    expect(CONTACT_EMAIL).toBe(SITE.email);
    expect(telHref(null)).toBeNull();
    expect(telHref("+1 (404) 555-0100")).toBe("tel:+14045550100");
  });

  it("renders a CONTACT line only when it is set: no placeholder text", () => {
    const footer = read("src/components/SiteFooter.tsx");
    expect(footer).toMatch(/\{CONTACT\.phone && tel \? \(/);
    for (const file of FILES) {
      expect(read(file), file).not.toMatch(/\[(founder ?name|your town|town|phone( number)?|hours|price)\]|\bTBD\b|Lorem/i);
    }
  });

  it("shows no price block anywhere for now", () => {
    expect(existsSync(join(ROOT, "src/components/PriceNote.tsx"))).toBe(false);
    for (const file of FILES) expect(read(file), file).not.toMatch(/PriceNote|One price per store, per month|within one working day/);
  });

  it("never says the price or the term is agreed", () => {
    const LEGAL = ["src/app/terms/"];
    for (const file of [...FILES, "src/lib/faq.ts", "src/app/llms.txt/route.ts"].filter((f) => !LEGAL.some((l) => f.startsWith(l)))) {
      expect(read(file), file).not.toMatch(/agree the price|term we agree|price agreed|by enquiry/i);
    }
  });

  it("names the scope plainly, and never claims a cross-store push", () => {
    expect(read("src/app/product/page.tsx")).toMatch(/Works with Verifone Commander\. Not Gilbarco Passport yet\./);
    expect(read("src/app/product/page.tsx")).toMatch(/One licence per store\. See all your stores in one place in the portal\./);
    for (const file of FILES) expect(read(file), file).not.toMatch(/all (your )?stores at once|to all stores/i);
  });
});



describe("the device-aware download buttons", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
  const IPAD_AS_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
  const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
  const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

  it("picks the platform from the client hint first, then the user agent, defaulting to desktop", () => {
    expect(pickPlatform(IPHONE)).toBe("ios");
    expect(pickPlatform(ANDROID)).toBe("android");
    expect(pickPlatform(WINDOWS)).toBe("desktop");
    expect(pickPlatform(IPAD_AS_MAC, null, 5)).toBe("ios");
    expect(pickPlatform(IPAD_AS_MAC, null, 0)).toBe("desktop");
    expect(pickPlatform(WINDOWS, "Android")).toBe("android");
    expect(pickPlatform("", "iOS")).toBe("ios");
    expect(pickPlatform("")).toBe("desktop");
  });

  it("renders the desktop case on the server, keeps one height, and is reused on Home and /download", () => {
    const actions = read("src/components/DeviceActions.tsx");
    expect(actions).toMatch(/useState<Platform>\("desktop"\)/);
    expect(actions).toMatch(/min-h-\[106px\]/);
    expect(actions).toMatch(/Get it on your PC/);
    expect(read("src/app/page.tsx")).toMatch(/<MobileActions/);
    for (const name of ["DesktopAction", "MobileActions", "LotteryAction"]) expect(read("src/app/download/page.tsx"), name).toMatch(new RegExp(`<${name}`));
  });
});

describe("A pack's life", () => {
  it("is five stacking cards driven by scroll, a plain list under reduced motion", () => {
    const life = read("src/components/PackLife.tsx");
    expect([...life.matchAll(/name: "([^"]+)",\n\s+line:/g)].map((m) => m[1])).toEqual([
      "Confirm the order",
      "Receive into inventory",
      "Activate on the rack",
      "Close every day",
      "Sold out"
    ]);
    expect(life).not.toMatch(/Settled|billed by the state|Available now|white box/i);
    expect(life).toMatch(/arrives in a white packet/);
    // The shared StackCards: sticky cards at rising offsets, native scroll; --cover settles the card beneath.
    expect(life).toMatch(/<StackCards\s/);
    const stack = read("src/components/StackCards.tsx");
    expect(stack).toMatch(/className="sticky motion-reduce:static"/);
    expect(stack).toMatch(/top: `calc\(var\(--header-h\) \+ 16px \+ \$\{index\} \* var\(--sd-stack-step\)\)`/);
    expect(stack).toMatch(/card\.style\.setProperty\("--cover"/);
    expect(stack).toMatch(/\(prefers-reduced-motion: reduce\)"\)\.matches\) return;/);
    expect(stack + life).not.toMatch(/wheel|preventDefault|scrollTo\(/);
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.sd-stack-card \{[^}]*transform: scale\(calc\(1 - var\(--cover, 0\) \* 0\.05\)\)/);
    expect(css).toMatch(/\.sd-stack-shade \{\s*opacity: calc\(var\(--cover, 0\) \* 0\.22\)/);
    // The StoreDesk Lottery icon on each card and on the current step of the indicator.
    expect(life).toMatch(/src="\/brand\/lottery\/lottery-mark\.png" alt=\{alt\}/);
    expect(stack).toMatch(/<ol ref=\{list\}/);
    expect(read("src/app/product/lottery/page.tsx")).toMatch(/<PackLife \/>/);
    expect(read("src/app/product/lottery/page.tsx")).not.toMatch(/Ticket prices:/);
  });
});

describe("the StoreDesk card", () => {
  it("is a tinted screen window on top, an index chip and a short title below, and one action", () => {
    const card = read("src/components/SignatureCard.tsx");
    expect(card).toMatch(/sd-card-window/);
    expect(card).toMatch(/padStart\(2, "0"\)/);
    expect(card).not.toMatch(/<Check\b/);
    const carousel = read("src/components/CardCarousel.tsx");
    expect(carousel).toMatch(/w-\[84%\]/);
    expect(carousel).toMatch(/snap-x snap-mandatory/);
    expect(carousel).toMatch(/aria-label=\{`Show card \$\{i \+ 1\} of \$\{items\.length\}`\}/);
  });
});

describe("StoreDesk Lottery, coming soon", () => {
  it("is never said to be available today, and every Lottery button asks to be told", () => {
    for (const file of FILES) expect(read(file), file).not.toMatch(/Available now/);
    expect(read("src/lib/site.ts")).toMatch(/LOTTERY_SOON = \{ label: "Tell me when it's ready", href: contactMailto\(\{ subject: "StoreDesk Lottery: tell me when it's ready" \}\) \}/);
    expect(read("src/app/product/lottery/page.tsx")).toMatch(/href=\{LOTTERY_SOON\.href\}/);
    expect(read("src/app/download/page.tsx")).toMatch(/LotteryAction href=\{LOTTERY_SOON\.href\}/);
    expect(read("src/components/SiteFooter.tsx")).toMatch(/Lottery \(coming soon\)/);
    expect(read("src/lib/site.ts")).not.toMatch(/\n  lottery: "/);
    expect(read("src/app/llms.txt/route.ts")).toMatch(/## StoreDesk Lottery \(coming soon\)/);
  });
});

describe("the page heroes and background", () => {
  it("share one mesh on every hero: blue top-left, a light centre, a light teal bottom-right, dots and grain; words on glass", () => {
    const hero = read("src/components/SlashHero.tsx");
    expect(hero).toMatch(/className="sd-hero-blend overflow-hidden"/);
    expect(hero).not.toMatch(/MarkS|S_PATH|markPaths/);
    expect(hero).toMatch(/sd-glass-panel sd-ink-reset/);
    for (const file of ["src/app/page.tsx", "src/app/download/page.tsx", "src/components/PageHero.tsx"]) {
      expect(read(file), file).toMatch(/SlashHero/);
    }
    // About uses the same mesh in a short band of its own.
    expect(read("src/app/about/page.tsx")).toMatch(/className="sd-hero-blend overflow-hidden"/);
    const css = read("src/app/globals.css");
    // Blue covers about the top-left half, teal-green the bottom-right half (lighter), meeting in a light band.
    expect(css).toMatch(/\.sd-hero-blend::before \{[\s\S]*?radial-gradient\(90% 120% at 0% 0%, #1747c8/);
    expect(css).toMatch(/radial-gradient\(90% 120% at 100% 100%, #1d9a86/);
    // Gradients stay under "Reduce transparency"; only frosted glass falls back.
    expect(css).not.toMatch(/prefers-reduced-transparency: reduce\) \{\s*\.sd-(site|hero-blend)/);
    expect(css).not.toMatch(/\.sd-hero-slash \{|\.sd-mark-s \{/);
  });

  it("has a Backoffice page carousel: pills, arrows, keyboard, a live region, no autoplay and no links", () => {
    const carousel = read("src/components/PageCarousel.tsx");
    expect(carousel).toMatch(/aria-roledescription="carousel"/);
    expect(carousel).toMatch(/role="tablist"/);
    expect(carousel).toMatch(/role="tabpanel"/);
    expect(carousel).toMatch(/aria-live="polite"/);
    expect(carousel).toMatch(/aria-label="Previous page"/);
    expect(carousel).toMatch(/event\.key === "ArrowRight"/);
    expect(carousel).not.toMatch(/setInterval|setTimeout|See products|href: "\/product#/);
    expect([...carousel.matchAll(/name: "([^"]+)"/g)].map((m) => m[1])).toEqual(["Products", "Reports", "Transactions", "Analytics", "Lottery"]);
  });
});

describe("Lottery, said once", () => {
  it("has one Coming soon per place, the Georgia logo once, and no link to the guide's lottery pages", () => {
    const lottery = read("src/app/product/lottery/page.tsx");
    // Once on the page itself (the metadata description says it for search results).
    expect(lottery.slice(lottery.indexOf("export default")).match(/Coming soon/g)?.length).toBe(1);
    expect(lottery).toMatch(/kicker=\{<span[^>]*>Coming soon<\/span>\}/);
    expect(lottery).toMatch(/<GeorgiaLotteryBadge soon=\{false\} logoOnly \/>/);
    for (const file of FILES) expect(read(file), file).not.toMatch(/DOCS\.lottery\b|DOCS\.lotterySetup/);
    expect(read("src/components/PageCarousel.tsx")).not.toMatch(/>Soon</);
    expect(read("src/app/download/page.tsx")).toMatch(/<GeorgiaLotteryBadge soon=\{false\} logoOnly \/>/);
  });
});

describe("the heroes, one structure", () => {
  it("fill the first screen from md, content centred, words left and a visual right on every page but About (a short band)", () => {
    const hero = read("src/components/SlashHero.tsx");
    expect(hero).toMatch(/content-center[^"]*md:min-h-\[calc\(100svh-var\(--header-h\)\)\]/);
    expect(hero).toMatch(/mx-auto grid max-w-\[1440px\]/);
    expect(hero).toMatch(/lg:grid-cols-\[minmax\(0,0\.45fr\)_minmax\(0,0\.55fr\)\]/);
    for (const file of ["src/app/page.tsx", "src/app/download/page.tsx"]) expect(read(file), file).toMatch(/<SlashHero[\s\S]*aside=\{/);
    expect(read("src/app/product/page.tsx")).toMatch(/aside=\{/);
    expect(read("src/app/product/lottery/page.tsx")).toMatch(/aside=\{/);
  });
});

describe("motion", () => {
  it("reveals on scroll through one observer, never hides what was on screen, and stays still with reduced motion", () => {
    const reveal = read("src/components/Reveal.tsx");
    expect(read("src/components/PageHero.tsx")).toMatch(/<RevealObserver \/>/);
    expect(reveal).toMatch(/\(prefers-reduced-motion: reduce\)"\)\.matches\) return;/);
    // Blocks already on screen are marked shown before anything is hidden.
    expect(reveal.indexOf('block.dataset.shown = "now"')).toBeLessThan(reveal.indexOf('classList.add("sd-reveal-ready")'));
    expect(reveal).toMatch(/observer\.unobserve\(entry\.target\)/);
    const css = read("src/app/globals.css");
    const motion = css.slice(css.indexOf("@keyframes sd-rise"));
    // Only transform-like properties and opacity move in the keyframes.
    for (const block of motion.match(/@keyframes [\w-]+ \{[\s\S]*?\n\}/g) ?? []) {
      expect(block, block).not.toMatch(/\b(width|height|top|left|right|bottom|margin|padding)\s*:/);
    }
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\/\* Reveal on scroll/);
  });
});
