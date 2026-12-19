import type { ReactNode } from 'react';

interface Props {
  title: string;
  description?: ReactNode;
  aside?: ReactNode;
}

/** Title row shared by every platform page. */
export function PageHeader({ title, description, aside }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-balance font-bold text-2xl tracking-tight sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-prose text-muted-foreground text-sm">
            {description}
          </p>
        ) : null}
      </div>
      {aside}
    </div>
  );
}
