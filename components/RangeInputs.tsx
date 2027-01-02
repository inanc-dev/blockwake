"use client";

import { parseRange, type Range } from "@/lib/history-filter";
import { translations, type Language } from "@/lib/i18n";

type Props = {
  range: Range;
  placeholders: Range;
  unit?: string;
  onChange: (range: Partial<Range>) => void;
  language: Language;
};

export function RangeInputs({ range, placeholders, unit, onChange, language }: Props) {
  const t = translations[language];
  const { invalid } = parseRange(range, language);

  return (
    <>
      <div className="range-inputs">
        {(["min", "max"] as const).map((field) => (
          <label key={field}>
            <span>
              {field === "min" ? t.minLabel : t.maxLabel} {unit}
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={placeholders[field]}
              value={range[field]}
              aria-invalid={invalid}
              maxLength={16}
              onChange={(e) => onChange({ [field]: e.target.value.replace(/[^\d.,]/g, "") })}
            />
          </label>
        ))}
      </div>
      {invalid && (
        <p className="range-error" role="alert">
          {t.invalidRange}
        </p>
      )}
    </>
  );
}
