'use client';

import { cn } from '@ncthub/utils/format';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function NavLinks({
  links,
}: {
  links: { href: string; label: string }[];
}) {
  const path = usePathname();
  return (
    <nav
      aria-label="Platform"
      className="-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      {links.map((l) => {
        const current = path === l.href || path.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'whitespace-nowrap rounded-md px-3 py-1.5 font-medium text-sm transition-colors',
              current
                ? 'bg-secondary text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
