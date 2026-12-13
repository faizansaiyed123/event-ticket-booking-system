import auditoriumImg from "../assets/event-auditorium.jpg";
import concertImg from "../assets/event-concert.jpg";
import venuePassImg from "../assets/event-venue.jpg";

export function AuthVisualPanel() {
  return (
    <div className="flex h-full flex-col justify-between overflow-hidden rounded-2xl bg-[#1C1917] p-5 text-[#FAF8F5] shadow-xs sm:p-7 lg:p-8">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[#D94E28]"
          />
          <span className="text-[11px] font-bold tracking-[0.08em] text-[#E7E5E4] uppercase">
            Event Ticket Booking System
          </span>
        </div>

        <h2 className="mt-4 text-2xl leading-tight font-bold tracking-[-0.025em] text-white sm:text-3xl">
          Live event discovery & verified ticket passes.
        </h2>

        {/* Multi-image editorial composition */}
        <div className="mt-5 space-y-3">
          <div className="group relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
            <img
              src={concertImg}
              alt="Live musicians performing on a warmly illuminated stage"
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-zinc-950/25 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 p-4">
              <span className="inline-flex items-center rounded-full border border-white/20 bg-zinc-950/60 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#FDBA74] uppercase backdrop-blur-xs">
                Live Shows & Stages
              </span>
              <p className="mt-1.5 text-sm font-semibold text-white">
                Explore upcoming schedules with live seat counts.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="group relative aspect-[16/10] overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
              <img
                src={auditoriumImg}
                alt="Architectural auditorium hall with tiered seating"
                className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-zinc-950/25 to-transparent"
              />
              <span className="absolute bottom-2.5 left-2.5 right-2.5 truncate text-xs font-semibold text-white">
                Scheduled Venues
              </span>
            </div>

            <div className="group relative aspect-[16/10] overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
              <img
                src={venuePassImg}
                alt="Cream entrance passes beside architectural brass doors"
                className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-zinc-950/25 to-transparent"
              />
              <span className="absolute bottom-2.5 left-2.5 right-2.5 truncate text-xs font-semibold text-white">
                Confirmed Passes
              </span>
            </div>
          </div>
        </div>
      </div>

      <dl className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-xs text-[#D6D3D1]">
        <div className="flex items-center gap-3">
          <dt className="font-bold text-[#FDBA74]">01</dt>
          <dd>Discover upcoming events with live seat availability</dd>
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
