import { Link, useLocation } from 'wouter';
import { Camera, Grid2x2, HelpCircle, Images } from 'lucide-react';
import { COPY } from '@/core/copy/en';

export function TabBar() {
  const [location] = useLocation();

  const tabs = [
    { href: '/', label: 'Booth', icon: Camera },
    { href: '/templates', label: COPY.nav.templates, icon: Grid2x2 },
    { href: '/creations', label: 'Creations', icon: Images },
    { href: '/help', label: COPY.nav.help, icon: HelpCircle },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-[200] glass border-t border-sand-300 px-2 pb-[var(--safe-bottom)]"
    >
      <ul className="flex items-center justify-around h-16 m-0 p-0 list-none">
        {tabs.map((tab) => {
          const active = location === tab.href;
          const Icon = tab.icon;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] rounded-2xl px-3 py-1 no-underline transition-colors ${
                  active ? 'text-rose-700 font-semibold' : 'text-cocoa-700'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2 : 1.5} />
                <span className="text-[0.6875rem]">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
