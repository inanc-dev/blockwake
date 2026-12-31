import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Addresses } from "@/components/Addresses";
import { detectLanguage } from "@/lib/detect-language";
import { translations } from "@/lib/i18n";
import { addressPath, isSection } from "@/lib/paths";

type Props = { params: Promise<{ section: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${translations[await detectLanguage()].addresses} | Blockwake` };
}

export default async function Page({ params }: Props) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  const language = await detectLanguage();
  if (`/${section}` !== addressPath(language)) redirect(addressPath(language));
  return <Addresses language={language} />;
}
