import { LiveFeed } from "@/components/LiveFeed";
import { detectLanguage } from "@/lib/detect-language";

export default async function Page() {
  return <LiveFeed language={await detectLanguage()} />;
}
