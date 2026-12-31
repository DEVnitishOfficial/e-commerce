import type { Metadata } from "next";
import { AddressBook } from "@/features/addresses/address-book";

export const metadata: Metadata = { title: "My addresses" };

export default function AddressesPage() {
  return <AddressBook />;
}
