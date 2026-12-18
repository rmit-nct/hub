import { Button } from '@ncthub/ui/button';
import Link from 'next/link';
import { signOut } from '../application/actions';

const PARTICIPANT_LINKS = [
  { href: '/team', label: 'My team' },
  { href: '/finder', label: 'Team Finder' },
  { href: '/match', label: 'Matching' },
  { href: '/profile', label: 'Profile' },
];

export function PlatformHeader({
  name,
  roles,
}: {
  name: string | null;
  roles: string[];
}) {
  const links = roles.includes('admin')
    ? [{ href: '/admin', label: 'Admin console' }]
    : roles.includes('judge')
      ? [{ href: '/judge', label: 'Judge' }]
      : PARTICIPANT_LINKS;
  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="font-bold">
          NEO League
        </Link>
        <nav className="flex flex-1 flex-wrap gap-3 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        {name ? (
          <span className="text-muted-foreground text-sm">{name}</span>
        ) : null}
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm">
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
