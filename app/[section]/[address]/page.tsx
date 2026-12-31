import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isAddress } from "viem";
import { AddressHistory } from "@/components/AddressHistory";
import { detectLanguage } from "@/lib/detect-language";
import { addressPath, isSection } from "@/lib/paths";

type Props = { params: Promise<{ section: string; address: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  return { title: `${address.slice(0, 8)}…${address.slice(-6)} | Blockwake` };
}

export default async function Page({ params }: Props) {
  const { section, address: raw } = await params;
  if (!isSection(section)) notFound();
  const language = await detectLanguage();
  const address = raw.toLowerCase();
  if (!isAddress(address)) redirect(addressPath(language));
  if (`/${section}` !== addressPath(language)) redirect(addressPath(language, address));
  return <AddressHistory key={address} address={address} language={language} />;
}
