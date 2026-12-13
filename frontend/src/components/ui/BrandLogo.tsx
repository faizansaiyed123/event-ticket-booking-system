interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2.5">
      <svg
        aria-hidden="true"
        viewBox="0 0 36 36"
        fill="none"
        className="h-8 w-8 shrink-0 rounded-lg shadow-xs"
      >
        <rect width="36" height="36" rx="9" fill="#D94E28" />
        <path
          d="M7.5 12.5a2.2 2.2 0 0 1 2.2-2.2h16.6a2.2 2.2 0 0 1 2.2 2.2v3a2.2 2.2 0 0 0 0 4.4v3.6a2.2 2.2 0 0 1-2.2 2.2H9.7a2.2 2.2 0 0 1-2.2-2.2v-3.6a2.2 2.2 0 0 0 0-4.4v-3Z"
          fill="#FAF8F5"
        />
        <line
          x1="22.5"
          y1="12"
          x2="22.5"
          y2="24"
          stroke="#D94E28"
          strokeWidth="1.6"
          strokeDasharray="2 2"
        />
        <path
          d="M12.5 18.2l2.1 2.1 4.4-4.4"
          stroke="#18181B"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact ? (
        <span className="truncate text-base font-bold tracking-[-0.02em] text-zinc-900 sm:text-lg">
          Event Ticket Booking
        </span>
      ) : null}
    </span>
  );
}
