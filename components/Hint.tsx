import { useId } from "react";

type Props = { text: string; focusable?: boolean; children: React.ReactNode };

export function Hint({ text, focusable = true, children }: Props) {
  const id = useId();
  return (
    <span
      className="hint"
      title={focusable ? undefined : ""}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={id}
    >
      {children}
      <span id={id} role="tooltip">
        {text}
      </span>
    </span>
  );
}
