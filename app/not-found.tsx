import { NoticePage } from "@/components/NoticePage";
import { detectLanguage } from "@/lib/detect-language";
import { translations } from "@/lib/i18n";

export default async function NotFound() {
  const language = await detectLanguage();
  const t = translations[language];
  return <NoticePage title={t.pageMissing} note={t.pageMissingNote} language={language} />;
}
