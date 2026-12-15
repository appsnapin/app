interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <div className="flex flex-col">
        <span className="text-[0.875rem] font-medium text-cocoa-900">{label}</span>
        {description && <span className="text-[0.75rem] text-cocoa-700">{description}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[26px] w-[44px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ${
          checked ? 'bg-rose-700' : 'bg-sand-300'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-[22px] w-[22px] rounded-full bg-white shadow transition-transform duration-150 ${
            checked ? 'translate-x-[18px]' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
