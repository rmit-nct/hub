interface SantaHatProps {
  className?: string;
}

// Seasonal Santa hat worn by the hero logo, drawn in the logo's flat, faceted
// style. To end the season, remove <SantaHat /> from the hero section.
export default function SantaHat({ className }: SantaHatProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 160" className={className}>
      {/* Cone, folding over to the right */}
      <path
        d="M30 122 L78 34 Q92 12 118 20 L176 66 L138 62 L164 122 Z"
        fill="#dc2626"
      />
      {/* Shaded side of the cone and the fold */}
      <path
        d="M118 20 L176 66 L138 62 L164 122 L126 122 L108 54 Z"
        fill="#a31621"
      />
      {/* Pom-pom */}
      <circle cx="176" cy="72" r="17" fill="#ffffff" />
      <path
        d="M188 60 A17 17 0 0 1 166 86 A22 22 0 0 0 188 60 Z"
        fill="#cbd5e1"
      />
      {/* Fur brim */}
      <rect x="14" y="112" width="166" height="36" rx="18" fill="#ffffff" />
      <path
        d="M22 138 Q97 144 178 124 A18 18 0 0 1 162 148 H32 A18 18 0 0 1 22 138 Z"
        fill="#cbd5e1"
      />
    </svg>
  );
}
