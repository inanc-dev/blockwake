import type { Metadata, Viewport } from "next";
import { Martian_Mono, Montserrat } from "next/font/google";
import { CoinProvider } from "@/components/CoinProvider";
import { FeedbackProvider } from "@/components/FeedbackProvider";
import { FeedProvider } from "@/components/FeedProvider";
import { WatchlistProvider } from "@/components/WatchlistProvider";
import { detectLanguage } from "@/lib/detect-language";
import { translations } from "@/lib/i18n";
import "./styles/base.css";
import "./styles/topbar.css";
import "./styles/hero.css";
import "./styles/list.css";
import "./styles/panel.css";
import "./styles/dialog.css";
import "./styles/feedback.css";
import "./styles/copy.css";
import "./styles/price.css";
import "./styles/transitions.css";

const montserrat = Montserrat({ subsets: ["latin", "latin-ext"], variable: "--font-montserrat" });
const martianMono = Martian_Mono({ subsets: ["latin"], variable: "--font-martian" });

export async function generateMetadata(): Promise<Metadata> {
  const t = translations[await detectLanguage()];
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: t.title,
    description: t.description,
    openGraph: { siteName: "Blockwake", type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#17151e", colorScheme: "dark" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const language = await detectLanguage();
  return (
    <html lang={language} className={`${montserrat.variable} ${martianMono.variable}`}>
      <body>
        <FeedProvider>
          <CoinProvider>
            <WatchlistProvider language={language}>
              <FeedbackProvider enabled={!!process.env.FEEDBACK_WEBHOOK_URL}>
                {children}
              </FeedbackProvider>
            </WatchlistProvider>
          </CoinProvider>
        </FeedProvider>
      </body>
    </html>
  );
}
