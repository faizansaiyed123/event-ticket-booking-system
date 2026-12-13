import auditoriumImg from "../assets/event-auditorium.jpg";
import concertImg from "../assets/event-concert.jpg";
import venuePassImg from "../assets/event-venue.jpg";

export function AuthVisualPanel() {
  return (
    <div className="relative flex h-full min-h-full w-full flex-col justify-between overflow-hidden bg-[#1C1917] p-8 text-[#FAF8F5] xl:p-12">
      {/* Full-bleed background photograph filling the entire left half */}
      <img
        src={concertImg}
        alt="Live performers on a warmly lit cultural venue stage"
        className="animate-fade-up absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-zinc-950/95 via-zinc-950/55 to-zinc-950/45"
      />

      {/* Top identity strip over visual */}
      <div className="animate-fade-up relative z-10 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-zinc-950/55 px-3.5 py-1.5 backdrop-blur-xs">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#D94E28]" />
          <span className="text-[11px] font-bold tracking-[0.08em] text-zinc-100 uppercase">
            Event Ticket Booking System
          </span>
        </div>
      </div>

      {/* Bottom composition: layered event thumbnails + product narrative */}
      <div className="animate-fade-up relative z-10 mt-auto max-w-xl pt-12">
        <div className="mb-5 grid grid-cols-2 gap-3">
          <div className="group relative aspect-[16/10] overflow-hidden rounded-xl border border-white/20 bg-zinc-900 shadow-sm">
            <img
              src={auditoriumImg}
              alt="Architectural auditorium hall with tiered seating"
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-zinc-950/20 to-transparent"
            />
            <span className="absolute bottom-2.5 left-3 right-3 truncate text-xs font-semibold text-white">
              Scheduled Venues
            </span>
          </div>

          <div className="group relative aspect-[16/10] overflow-hidden rounded-xl border border-white/20 bg-zinc-900 shadow-sm">
            <img
              src={venuePassImg}
              alt="Cream entrance passes beside architectural brass doors"
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-zinc-950/20 to-transparent"
            />
            <span className="absolute bottom-2.5 left-3 right-3 truncate text-xs font-semibold text-white">
              Confirmed Passes
            </span>
          </div>
        </div>

        <h2 className="text-2xl leading-tight font-bold tracking-[-0.025em] text-white xl:text-3xl">
          Live event discovery & verified ticket passes.
        </h2>

        <dl className="mt-4 space-y-2 border-t border-white/20 pt-4 text-xs text-zinc-200 xl:text-sm">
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
    </div>
  );
}
