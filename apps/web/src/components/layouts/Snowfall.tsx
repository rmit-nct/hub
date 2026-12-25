import { cn } from '@ncthub/utils/format';
import styles from './Snowfall.module.css';

// Seasonal snowfall for the public/marketing pages: decorative, CSS-only and
// non-interactive. To end the season, remove <Snowfall /> from the layout.

// Values are derived from the index, not random, so every render matches.
// Negative delays start the flakes mid-fall instead of all at the top.
const FLAKES = Array.from({ length: 45 }, (_, i) => ({
  id: i,
  left: (i * 61.8) % 100,
  size: 3 + ((i * 5) % 4),
  opacity: 0.4 + ((i * 3) % 5) * 0.1,
  fallSeconds: 12 + ((i * 7) % 10),
  swaySeconds: 3 + (i % 3),
  delaySeconds: -((i * 8.3) % 22),
}));

export default function Snowfall() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {FLAKES.map((flake) => (
        <span
          key={flake.id}
          className={styles.flake}
          style={{
            left: `${flake.left.toFixed(1)}%`,
            opacity: flake.opacity.toFixed(1),
            animationDuration: `${flake.fallSeconds}s`,
            animationDelay: `${flake.delaySeconds.toFixed(1)}s`,
          }}
        >
          <span
            // White flakes vanish on the light theme, so tint them there.
            className={cn(styles.dot, 'bg-sky-400 dark:bg-white')}
            style={{
              width: flake.size,
              height: flake.size,
              animationDuration: `${flake.swaySeconds}s`,
            }}
          />
        </span>
      ))}
    </div>
  );
}
