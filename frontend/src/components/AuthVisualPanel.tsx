export function AuthVisualPanel() {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl bg-[#1C1917] p-6 text-[#FAF8F5] sm:p-8 lg:p-10">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#D94E28] text-white"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path d="M2.5 5.5A2 2 0 0 1 4.5 3.5h11a2 2 0 0 1 2 2v2.1a1.9 1.9 0 0 0 0 3.8v3.1a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-3.1a1.9 1.9 0 0 0 0-3.8V5.5Z" />
            </svg>
          </span>
          <span className="text-[11px] font-bold tracking-[0.08em] text-[#E7E5E4] uppercase">
            Event Ticket Booking System
          </span>
        </div>

        <h2 className="mt-6 text-2xl leading-tight font-bold tracking-[-0.025em] text-white sm:text-3xl">
          Live event discovery & verified ticket passes.
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-[#D6D3D1]">
          Sign in or register to search upcoming events, check live remaining capacity, and manage your ticket bookings.
        </p>

        {/* Ticket & venue artwork */}
        <div className="mt-6 overflow-hidden rounded-xl border border-white/10 bg-white/5 p-3">
          <svg
            aria-hidden="true"
            viewBox="0 0 360 156"
            fill="none"
            className="h-36 w-full"
          >
            <rect width="360" height="156" rx="10" fill="#292524" />
            <path
              d="M28 134C64 82 118 58 180 58C242 58 296 82 332 134"
              stroke="#44403C"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <rect x="64" y="34" width="232" height="92" rx="12" fill="#FAF8F5" />
            <line
              x1="226"
              y1="42"
              x2="226"
              y2="118"
              stroke="#D6D3D1"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <rect x="82" y="50" width="54" height="14" rx="7" fill="#FDF1ED" />
            <rect x="89" y="55" width="40" height="4" rx="2" fill="#D94E28" />
            <rect x="82" y="74" width="122" height="10" rx="5" fill="#18181B" />
            <rect x="82" y="92" width="88" height="7" rx="3.5" fill="#78716C" />
            <rect x="244" y="52" width="34" height="34" rx="7" fill="#FFFFFF" stroke="#E7E5E4" />
            <path
              d="M253 69L258 74L270 62"
              stroke="#0F766E"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="244" y="96" width="34" height="6" rx="3" fill="#D94E28" />
          </svg>
        </div>
      </div>

      <dl className="mt-6 space-y-3 border-t border-white/10 pt-5 text-xs text-[#D6D3D1]">
        <div className="flex items-center gap-3">
          <dt className="font-bold text-[#FDBA74]">01</dt>
          <dd>Discover upcoming events with live seat counts</dd>
        </div>
        <div className="flex items-center gap-3">
          <dt className="font-bold text-[#FDBA74]">02</dt>
          <dd>Reserve seats accurately with locked booking prices</dd>
        </div>
        <div className="flex items-center gap-3">
          <dt className="font-bold text-[#FDBA74]">03</dt>
          <dd>Manage your passes and cancel before showtime</dd>
        </div>
      </dl>
    </div>
  );
}
