import { Link, useLocation } from 'wouter';
import { Settings } from 'lucide-react';
import { Wordmark } from '@/components/brand/Wordmark';
import { COPY } from '@/core/copy/en';
import { useCompositionStore } from '@/store/composition';

export function TopBar() {
  const [location] = useLocation();
  const hasComposition = useCompositionStore((s) => Boolean(s.composition));

  const links = [
    { href: '/', label: COPY.nav.home },
    { href: '/templates', label: COPY.nav.templates },
    { href: '/creations', label: COPY.nav.creations },
    { href: '/help', label: COPY.nav.help },
  ];

  return (
    <header className="hidden lg:flex items-center justify-between h-16 px-6 border-b border-sand-300 bg-ivory-50/80 backdrop-blur-md sticky top-0 z-[200]">
      <Link href="/" className="no-underline">
        <Wordmark size="sm" />
      </Link>

      <nav aria-label="Primary" className="flex items-center gap-1">
        {links.map((item) => {
          const active = location === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-4 py-2 rounded-full text-[0.875rem] font-medium transition-colors no-underline ${
                active
                  ? 'bg-blush-200 text-rose-900'
                  : 'text-cocoa-700 hover:text-cocoa-900 hover:bg-cream-200/70'
              }`}
            >
              {item.label}
            </Link>
          );
        })}

        {hasComposition ? (
          <Link
            href="/studio"
            className={`px-4 py-2 rounded-full text-[0.875rem] font-medium transition-colors no-underline ${
              location.startsWith('/studio')
                ? 'bg-rose-700 text-white'
                : 'bg-blush-300/60 text-rose-900 hover:bg-blush-300'
            }`}
          >
            {COPY.nav.resumeDraft}
          </Link>
        ) : (
          <span
            title={COPY.nav.studioDisabledTooltip}
            aria-disabled="true"
            className="px-4 py-2 rounded-full text-[0.875rem] font-medium text-cocoa-500 cursor-not-allowed"
          >
            {COPY.nav.studio}
          </span>
        )}
      </nav>

      <Link
        href="/settings"
        aria-label={COPY.nav.settings}
        className={`p-2.5 rounded-full transition-colors ${
          location === '/settings'
            ? 'bg-blush-200 text-rose-900'
            : 'text-cocoa-700 hover:bg-cream-200'
        }`}
      >
        <Settings className="w-5 h-5" strokeWidth={1.5} />
      </Link>
    </header>
  );
}
