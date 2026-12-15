interface WordmarkProps {
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}

export function Wordmark({ size = 'md', light = false }: WordmarkProps) {
  const height = size === 'sm' ? 26 : size === 'lg' ? 38 : 30;
  const color = light ? '#FBF8F5' : '#342C30';

  return (
    <span
      className="inline-flex items-center gap-2.5 select-none"
      style={{ color }}
      aria-label="SNAPIN"
    >
      <img
        src="/icons/logo.png"
        alt=""
        aria-hidden="true"
        className="w-auto object-contain"
        style={{ height }}
      />
      <span
        className="font-display italic tracking-tight leading-none"
        style={{ fontSize: size === 'sm' ? '1.4rem' : size === 'lg' ? '2rem' : '1.65rem' }}
      >
        snapin
      </span>
    </span>
  );
}
