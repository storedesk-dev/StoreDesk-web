/** A store's people: the logins with an active assignment to it (D-22: access is to a store). */

import type { AppUser, Assignment } from "./api";

export interface Person {
  user: AppUser;
  assignment: Assignment;
}

/** People with an active assignment to `storeId`, by login. */
export function peopleAt(users: readonly AppUser[], storeId: string): Person[] {
  const out: Person[] = [];
  for (const user of users) {
    const assignment = user.assignments.find((a) => a.status === "active" && a.storeId === storeId);
    if (assignment) out.push({ user, assignment });
  }
  return out.sort((a, b) => a.user.email.localeCompare(b.user.email));
}
