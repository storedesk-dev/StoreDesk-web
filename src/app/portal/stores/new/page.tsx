import type { Metadata } from "next";
import { NewStoreForm } from "./NewStoreForm";

export const metadata: Metadata = { title: "Add a store" };

export default function NewStorePage() {
  return <NewStoreForm />;
}
