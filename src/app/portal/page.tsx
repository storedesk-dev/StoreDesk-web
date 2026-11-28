import { Suspense } from "react";
import { PortalHome } from "./_components/PortalHome";

/** `/` on the portal host: sign in when signed out, the person's stores when signed in. */
export default function PortalHomePage() {
  return (
    <Suspense>
      <PortalHome />
    </Suspense>
  );
}
