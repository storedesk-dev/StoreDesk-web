/**
 * New store, behind the scenes (docs/design/site-redesign-2026-11.md, "Admin console").
 *
 * The console shows one guided form; the data model still keeps an organization record above the
 * store (D-22 stops showing it, not storing it). So the form chains the existing admin calls:
 *
 *   POST /organizations                         the record, named after the store, with a generated tag
 *   POST /organizations/{org}/stores            the store, with its own licence
 *   POST /stores/{store}/setup-keys {show}      the setup key to hand over
 *
 * Each step's result is kept, so "Try again" after a failure picks up where it stopped and never
 * makes a second record or a second store.
 */

import { ApiError, errorMessage, type IssuedSetupKey, type NewLicenseInput, type api } from "./api";
import { suggestOrgTag } from "./format";

export interface NewStoreInput {
  name: string;
  storeNumber?: string;
  address?: string;
  timeZone: string;
  contactEmail?: string;
  licence: NewLicenseInput;
  /** Show the setup key to copy (default), or e-mail it to `contactEmail`. */
  deliver?: "show" | "email";
}

export interface NewStoreProgress {
  organizationId?: string;
  storeId?: string;
  setupKey?: IssuedSetupKey;
  /** Why the setup key could not be issued; the store exists, and the key can be issued from its page. */
  keyProblem?: string;
}

export type NewStoreClient = Pick<typeof api, "createOrganization" | "createStore" | "issueSetupKey">;

const TAG_TRIES = 4;

function randomSuffix(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/**
 * The record's tag: from the store's name, then with a short random ending if that is taken. Phones
 * no longer type it (they sign in with e-mail and password, then pick the store), so it only has
 * to be unique and valid.
 */
export function recordTag(name: string, attempt: number, suffix: () => string = randomSuffix): string {
  const base = suggestOrgTag(name).slice(0, 34).replace(/-+$/g, "") || "store";
  return attempt === 0 ? base : `${base}-${suffix()}`;
}

function tagTaken(e: unknown): boolean {
  return e instanceof ApiError && e.status === 409 && (e.code === "SLUG_TAKEN" || e.code === "HTTP_409");
}

/**
 * Run the steps still to do. Calls `onProgress` after each one, so the caller keeps what is done
 * even when a later step throws. Throws on a record or store failure; a setup key failure is
 * returned as `keyProblem`, because the store is made by then.
 */
export async function createStoreChain(
  client: NewStoreClient,
  input: NewStoreInput,
  done: NewStoreProgress,
  onProgress: (progress: NewStoreProgress) => void = () => {}
): Promise<NewStoreProgress> {
  let progress: NewStoreProgress = { ...done };
  const name = input.name.trim();

  if (!progress.organizationId) {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < TAG_TRIES && !progress.organizationId; attempt += 1) {
      try {
        const res = await client.createOrganization({
          name,
          slug: recordTag(name, attempt),
          billingEmail: input.contactEmail?.trim() || undefined
        });
        progress = { ...progress, organizationId: res.organization.organizationId };
      } catch (e) {
        if (!tagTaken(e)) throw e;
        lastError = e;
      }
    }
    if (!progress.organizationId) throw lastError ?? new Error("Couldn't create the store.");
    onProgress(progress);
  }

  if (!progress.storeId) {
    const res = await client.createStore(progress.organizationId!, {
      name,
      storeNumber: input.storeNumber?.trim() || undefined,
      address: input.address?.trim() || undefined,
      contactEmail: input.contactEmail?.trim() || undefined,
      timeZone: input.timeZone,
      storeLicense: input.licence
    });
    progress = { ...progress, storeId: res.store.storeId };
    onProgress(progress);
  }

  if (!progress.setupKey) {
    try {
      const key = await client.issueSetupKey(progress.storeId!, input.deliver ?? "show");
      progress = { ...progress, setupKey: key, keyProblem: undefined };
    } catch (e) {
      progress = { ...progress, keyProblem: errorMessage(e, "Couldn't issue the setup key.") };
    }
    onProgress(progress);
  }

  return progress;
}

/** Licence terms the form offers; anything else is typed in days. */
export const TERM_CHOICES = [
  { days: 365, label: "1 year" },
  { days: 1825, label: "5 years" }
] as const;

export const DOWNLOAD_URL = "https://storedesk.net/download";
