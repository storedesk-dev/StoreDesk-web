import type { Metadata } from "next";
import { PortalSessionProvider } from "./_components/PortalSession";

/**
 * The customer portal (portal.storedesk.net): store owners make an account, add a store, apply for
 * a licence and see their licence and usage. Contract: docs/design/portal-build-2026-11.md.
 *
 * The middleware serves it on the portal host only, rewriting `/<path>` to `/portal/<path>`, so links
 * in here are written without the prefix (`_lib/href.ts`). Nothing in it is for search engines.
 */
export const metadata: Metadata = {
  title: { default: "StoreDesk portal", template: "%s · StoreDesk portal" },
  description: "Sign in to manage your StoreDesk stores and licences.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: null }
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalSessionProvider>{children}</PortalSessionProvider>;
}
