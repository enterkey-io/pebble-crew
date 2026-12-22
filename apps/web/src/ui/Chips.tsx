import { ToggleGroup, ToggleGroupItem } from '../components/ui/toggle-group';

/** Single-select filter pills (DESIGN.md, Chips). They scroll sideways on a phone. */
export function Chips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      spacing={2}
      className="pc-chips w-full max-w-full flex-nowrap overflow-x-auto pointer-coarse:-my-1 pointer-coarse:py-1 md:flex-wrap"
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const option = options.find((o) => o.value === next);
        if (option) onChange(option.value);
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="pc-chip h-9 shrink-0 rounded-full bg-secondary px-3.5 text-[length:var(--text-ui)] data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
