"use client";

import type { StoreTabProps } from "./shared";
import { LicenseTab } from "./LicenseTab";
import { PcPhonesTab } from "./PcPhonesTab";

/**
 * Setup & PC: everything a store needs to run, as cards in this order — licence, setup key, store
 * PC, phones and the phone link, the StoreDesk Lottery PC, and the support code.
 */
export function SetupPcTab(props: StoreTabProps) {
  return (
    <div className="space-y-5">
      <LicenseTab {...props} />
      <PcPhonesTab {...props} />
    </div>
  );
}
