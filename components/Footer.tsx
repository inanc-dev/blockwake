import { translations, type Language } from "@/lib/i18n";
import { Feedback } from "./Feedback";
import { LanguageSwitch } from "./LanguageSwitch";

const SOURCES = [
  { name: "publicnode", url: "https://ethereum-rpc.publicnode.com" },
  { name: "Routescan", url: "https://routescan.io" },
  { name: "Coinbase", url: "https://www.coinbase.com" },
];

export function Footer({ note, language }: { note: string; language: Language }) {
  const t = translations[language];
  return (
    <footer>
      <div className="footnote">
        <p>{note}</p>
        <LanguageSwitch language={language} />
      </div>
      <div className="credits">
        <span>
          <strong>Blockwake</strong>{" "}
          <a href="https://github.com/inanc-dev" target="_blank" rel="noreferrer">
            inanc-dev
          </a>
        </span>
        <span className="sources">
          {t.dataFrom}
          {SOURCES.map(({ name, url }) => (
            <a key={name} href={url} target="_blank" rel="noreferrer">
              {name}
            </a>
          ))}
        </span>
        <span className="footer-links">
          <Feedback language={language} />
          <a href="https://github.com/inanc-dev/blockwake" target="_blank" rel="noreferrer">
            {t.sourceCode}
          </a>
        </span>
      </div>
    </footer>
  );
}
