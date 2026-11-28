"use client";

import type { StoreTabProps } from "./shared";
import { StorePeople } from "./StorePeople";
import { RolesTab } from "./RolesTab";
import { AccessPreviewTab } from "./AccessPreviewTab";

/** People & roles: who signs in here, the store's roles, then what each role sees at this store. */
export function PeopleRolesTab(props: StoreTabProps) {
  return (
    <div className="space-y-8">
      <StorePeople {...props} />

      <section aria-labelledby="store-roles" className="space-y-3 border-t border-slate-200 pt-6">
        <h2 id="store-roles" className="text-[15px] font-bold">
          Roles
        </h2>
        <RolesTab {...props} />
      </section>

      <section aria-labelledby="store-role-pages" className="space-y-3 border-t border-slate-200 pt-6">
        <h2 id="store-role-pages" className="text-[15px] font-bold">
          What each role sees
        </h2>
        <AccessPreviewTab {...props} />
      </section>
    </div>
  );
}
