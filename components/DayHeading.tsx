import { translations, type Language } from "@/lib/i18n";

export function DayHeading({ day, language }: { day: string | null; language: Language }) {
  const text = day ?? translations[language].pending;
  return (
    <li className="group" data-key={text}>
      <p>
        <span className="node" aria-hidden="true" />
        <b>{text}</b>
      </p>
    </li>
  );
}
