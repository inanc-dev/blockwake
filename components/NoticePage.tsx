"use client";

import Link from "next/link";
import { translations, type Language } from "@/lib/i18n";
import { SOLIDS } from "@/lib/solids";
import { Backdrop } from "./Backdrop";
import { Outline } from "./Outline";
import { PageTransition } from "./PageTransition";
import { TopBar } from "./TopBar";

type Props = { title: string; note: string; language: Language; tryAgain?: () => void };

export function NoticePage({ title, note, language, tryAgain }: Props) {
  const t = translations[language];
  return (
    <>
      <title>{`${title} | Blockwake`}</title>
      <PageTransition name="hero" language={language}>
        <section className="hero notice-page">
          <Backdrop scene="eth" />
          <TopBar language={language} />
          <PageTransition name="summary" language={language}>
            <div className="summary">
              <Outline drawing={SOLIDS.eth} />
              <h1 className="page-title">{title}</h1>
              <p className="lookup-hint">{note}</p>
              <div className="notice-actions">
                {tryAgain && (
                  <button type="button" onClick={tryAgain}>
                    {t.tryAgain}
                  </button>
                )}
                <Link href="/" transitionTypes={["back"]}>
                  {t.goToLive}
                </Link>
              </div>
            </div>
          </PageTransition>
        </section>
      </PageTransition>
    </>
  );
}
