import { Button } from '@ncthub/ui/button';
import Link from 'next/link';
import { signOut } from '../application/actions';
import { NavLinks } from './nav-links';

const PARTICIPANT_LINKS = [
  { href: '/team', label: 'My team' },
  { href: '/finder', label: 'Team Finder' },
  { href: '/match', label: 'Matching' },
  { href: '/submissions', label: 'Submissions' },
  { href: '/scores', label: 'Scores' },
  { href: '/profile', label: 'Profile' },
];

const ADMIN_LINKS = [
  { href: '/admin', label: 'Admin console' },
  { href: '/admin/hackathon', label: 'Hackathon Day' },
  { href: '/admin/leaderboard', label: 'Leaderboard' },
  { href: '/admin/exports', label: 'Exports' },
  { href: '/checkin', label: 'Check-in' },
];

/** The NEO League wordmark: navy type with the club's amber spark. */
export function Wordmark() {
  return (
    <span className="flex items-center gap-2 font-extrabold text-primary tracking-tight">
      <span
        aria-hidden
        className="size-2.5 rotate-45 rounded-[2px] bg-[var(--nl-amber)]"
      />
      NEO League
    </span>
  );
}

export function PlatformHeader({
  name,
  roles,
}: {
  name: string | null;
  roles: string[];
}) {
  const links = roles.includes('admin')
    ? ADMIN_LINKS
    : roles.includes('judge')
      ? [{ href: '/judge', label: 'Judge' }]
      : roles.includes('checkin')
        ? [{ href: '/checkin', label: 'Check-in' }]
        : PARTICIPANT_LINKS;
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
        <Link href="/" aria-label="NEO League home">
          <Wordmark />
        </Link>
        <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1">
          <NavLinks links={links} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {name ? (
            <span className="hidden max-w-48 truncate text-muted-foreground text-sm sm:inline">
              {name}
            </span>
          ) : null}
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
