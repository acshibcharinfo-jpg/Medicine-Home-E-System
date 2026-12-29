interface BrandEmblemProps {
  className?: string;
  variant?: 'default' | 'light' | 'print';
}

export function BrandEmblem({ className = 'w-11 h-11', variant = 'default' }: BrandEmblemProps) {
  const houseStroke =
    variant === 'light' ? '#FFFFFF' : variant === 'print' ? '#0B3B2E' : '#0B6B53';
  const crossFill =
    variant === 'light' ? '#6EE7B7' : variant === 'print' ? '#0B6B53' : '#0B6B53';
  const roofBg =
    variant === 'light'
      ? 'rgba(255,255,255,0.12)'
      : variant === 'print'
        ? '#E8F3EF'
        : '#E5F3EE';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Clean house outline framing a pharmacy medical cross */}
      <path
        d="M32 7L8 27V54C8 55.6569 9.34315 57 11 57H53C54.6569 57 56 55.6569 56 54V27L32 7Z"
        fill={roofBg}
        stroke={houseStroke}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M4 29L32 6L60 29"
        stroke={houseStroke}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="27" y="25" width="10" height="22" rx="2" fill={crossFill} />
      <rect x="21" y="31" width="22" height="10" rx="2" fill={crossFill} />
    </svg>
  );
}
