import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isAddress } from "viem";
import { AddressHistory } from "@/components/AddressHistory";
import { isCoin } from "@/lib/coins";
import { detectLanguage } from "@/lib/detect-language";
import { addressPath, isSection } from "@/lib/paths";

type Props = {
  params: Promise<{ section: string; address: string }>;
  searchParams: Promise<{ coin?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  return { title: `${address.slice(0, 8)}…${address.slice(-6)} | Blockwake` };
}

export default async function Page({ params, searchParams }: Props) {
  const { section, address: raw } = await params;
  if (!isSection(section)) notFound();
  const language = await detectLanguage();
  const address = raw.toLowerCase();
  if (!isAddress(address)) redirect(addressPath(language));
  if (`/${section}` !== addressPath(language)) redirect(addressPath(language, address));
  const { coin } = await searchParams;
  const requestedCoin = typeof coin === "string" && isCoin(coin) ? coin : null;
  return (
    <AddressHistory
      key={address}
      address={address}
      requestedCoin={requestedCoin}
      language={language}
    />
  );
}
