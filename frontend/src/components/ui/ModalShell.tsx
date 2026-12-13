import { useEffect, type ReactNode } from "react";

interface ModalShellProps {
  titleId: string;
  eyebrow: string;
  eyebrowTone?: "accent" | "danger";
  title: string;
  subtitle?: string;
  closeLabel: string;
  isBusy?: boolean;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}

export function ModalShell({
  titleId,
  eyebrow,
  eyebrowTone = "accent",
  title,
  subtitle,
  closeLabel,
  isBusy = false,
  maxWidthClass = "max-w-lg",
  onClose,
  children,
}: ModalShellProps) {
  useEffect(() => {
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape" && !isBusy) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isBusy, onClose]);

  const eyebrowClass =
    eyebrowTone === "danger" ? "text-rose-700" : "text-[#D94E28]";

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`animate-modal-enter max-h-[90dvh] w-full ${maxWidthClass} overflow-x-hidden overflow-y-auto rounded-t-2xl border border-[#E6E1D8] bg-white p-4 shadow-lg sm:rounded-2xl sm:p-6`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#EFECE6] pb-4">
          <div className="min-w-0">
            <p
              className={`text-[11px] font-bold tracking-[0.08em] uppercase ${eyebrowClass}`}
            >
              {eyebrow}
            </p>
            <h2
              id={titleId}
              className="mt-1 text-lg font-bold tracking-[-0.02em] break-words text-zinc-900 sm:text-xl"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-xs font-medium break-words text-zinc-500">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label={closeLabel}
            className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-[#D4CDC0] hover:bg-[#F3EFE8] active:scale-[0.98] focus:ring-2 focus:ring-[#D94E28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="mt-5 min-w-0">{children}</div>
      </div>
    </div>
  );
}
