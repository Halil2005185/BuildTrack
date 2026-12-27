/** One filter above a list. all = the text of "no filter". */
export function FilterSelect({ label, all, value, options, onChange }: {
  label: string;
  all: string;
  value: string | number | undefined;
  options: { id: string; name: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <select aria-label={label} value={value ?? ''} onChange={(event) => onChange(event.target.value)}
      className={`h-10 max-w-56 min-w-0 cursor-pointer rounded-md border bg-surface px-2 text-sm text-primary max-sm:max-w-none max-sm:flex-[1_1_40%] ${value ? 'border-primary font-semibold' : 'border-line'}`}>
      <option value="">{all}</option>
      {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
    </select>
  );
}
