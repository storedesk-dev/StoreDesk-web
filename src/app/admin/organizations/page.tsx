import { redirect } from "next/navigation";

/**
 * Organizations are gone from the console: a store is the tenant (D-22). Old links land on the
 * stores list, and `?new=1` on the New store page.
 */
export default async function OrganizationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { new: wantsNew } = await searchParams;
  redirect(wantsNew ? "/admin/stores/new" : "/admin/stores");
}
