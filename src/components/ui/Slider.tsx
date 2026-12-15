import * as RadixSlider from '@radix-ui/react-slider';

interface SliderProps {
  label: string;
  value: number;
  defaultValue?: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  formatValue?: (value: number) => string;
}

export function Slider({
  label,
  value,
  defaultValue = 0,
  min,
  max,
  step = 1,
  onChange,
  onCommit,
  formatValue,
}: SliderProps) {
  const display = formatValue ? formatValue(value) : String(value);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit?.(defaultValue);
          }}
          title="Double-click to reset"
          className="text-[0.8125rem] font-medium text-cocoa-900 text-left cursor-pointer hover:text-rose-700"
        >
          {label}
        </button>
        <span className="font-mono text-[0.75rem] text-cocoa-700 tabular-nums">{display}</span>
      </div>
      <RadixSlider.Root
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([v]) => {
          if (typeof v === 'number') onChange(v);
        }}
        onValueCommit={([v]) => {
          if (typeof v === 'number') onCommit?.(v);
        }}
        className="relative flex items-center select-none touch-none w-full h-11"
      >
        <RadixSlider.Track className="bg-sand-300 relative grow rounded-full h-1">
          <RadixSlider.Range className="absolute bg-rose-700 rounded-full h-full" />
        </RadixSlider.Track>
        <RadixSlider.Thumb
          onDoubleClick={() => {
            onChange(defaultValue);
            onCommit?.(defaultValue);
          }}
          className="block w-6 h-6 bg-white border-2 border-rose-700 rounded-full shadow-sm hover:scale-105 focus:outline-none focus:ring-2 focus:ring-rose-700/40 cursor-grab active:cursor-grabbing"
        />
      </RadixSlider.Root>
    </div>
  );
}
