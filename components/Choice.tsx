type Props<T extends string> = {
  label: string;
  options: { value: T; text: string; title?: string }[];
  picked: T;
  onPick: (value: T) => void;
};

export function Choice<T extends string>({ label, options, picked, onPick }: Props<T>) {
  const position = options.findIndex((option) => option.value === picked);
  return (
    <div
      className="choice"
      role="group"
      aria-label={label}
      style={{ "--options": options.length, "--picked": position } as React.CSSProperties}
    >
      {options.map(({ value, text, title }) => (
        <button
          key={value}
          type="button"
          title={title}
          aria-pressed={value === picked}
          onClick={() => onPick(value)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
