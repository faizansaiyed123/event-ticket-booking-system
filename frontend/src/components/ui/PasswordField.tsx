import { useState, type ChangeEvent, type CSSProperties } from "react";

import { INPUT_FIELD_CLASS } from "./uiClasses";

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}

const SVG_PART_TRANSITION =
  "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out";

function MonkeyEyeGlyph({ isVisible }: { isVisible: boolean }) {
  const eyesStyle: CSSProperties = {
    transformBox: "fill-box",
    transformOrigin: "center",
    transition: SVG_PART_TRANSITION,
    transform: isVisible ? "scaleY(1)" : "scaleY(0.15)",
    opacity: isVisible ? 1 : 0,
  };

  const closedLidsStyle: CSSProperties = {
    transformBox: "fill-box",
    transformOrigin: "center",
    transition: SVG_PART_TRANSITION,
    opacity: isVisible ? 0 : 1,
  };

  const leftHandStyle: CSSProperties = {
    transformBox: "fill-box",
    transformOrigin: "center",
    transition: SVG_PART_TRANSITION,
    transform: isVisible
      ? "translate(-4px, 7px) rotate(-16deg) scale(0.85)"
      : "translate(0px, 0px) rotate(0deg) scale(1)",
    opacity: isVisible ? 0 : 1,
  };

  const rightHandStyle: CSSProperties = {
    transformBox: "fill-box",
    transformOrigin: "center",
    transition: SVG_PART_TRANSITION,
    transform: isVisible
      ? "translate(4px, 7px) rotate(16deg) scale(0.85)"
      : "translate(0px, 0px) rotate(0deg) scale(1)",
    opacity: isVisible ? 0 : 1,
  };

  return (
    <svg
      aria-hidden="true"
      data-monkey-state={isVisible ? "visible" : "hidden"}
      viewBox="0 0 32 32"
      fill="none"
      className="h-7 w-7 shrink-0 overflow-hidden"
    >
      {/* Ears */}
      <circle cx="5.5" cy="15" r="3.2" fill="#E8D8C8" stroke="#27272A" strokeWidth="1.5" />
      <circle cx="5.5" cy="15" r="1.4" fill="#D94E28" fillOpacity="0.28" />
      <circle cx="26.5" cy="15" r="3.2" fill="#E8D8C8" stroke="#27272A" strokeWidth="1.5" />
      <circle cx="26.5" cy="15" r="1.4" fill="#D94E28" fillOpacity="0.28" />

      {/* Head */}
      <ellipse cx="16" cy="15.5" rx="9.8" ry="8.8" fill="#8C5E3C" stroke="#27272A" strokeWidth="1.5" />

      {/* Face mask */}
      <path
        d="M9.6 14.3c0-2.8 2.8-4.5 6.4-4.5s6.4 1.7 6.4 4.5c0 1.5-.7 2.8-1.7 3.7.3.7.5 1.4.5 2.1 0 2.2-2.3 3.8-5.2 3.8s-5.2-1.6-5.2-3.8c0-.7.2-1.4.5-2.1-1-.9-1.7-2.2-1.7-3.7Z"
        fill="#FAF3EA"
      />

      {/* Open eyes */}
      <g className="monkey-anim" style={eyesStyle}>
        <path
          d="M10.7 11.4c.8-.7 2-.7 2.8 0M18.5 11.4c.8-.7 2-.7 2.8 0"
          stroke="#27272A"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="12.3" cy="14.5" r="2.2" fill="#FFFFFF" stroke="#27272A" strokeWidth="1.2" />
        <circle cx="19.7" cy="14.5" r="2.2" fill="#FFFFFF" stroke="#27272A" strokeWidth="1.2" />
        <circle cx="12.4" cy="14.5" r="1.15" fill="#18181B" />
        <circle cx="19.8" cy="14.5" r="1.15" fill="#18181B" />
        <circle cx="12.9" cy="13.9" r="0.4" fill="#FFFFFF" />
        <circle cx="20.3" cy="13.9" r="0.4" fill="#FFFFFF" />
      </g>

      {/* Closed eye curves */}
      <g className="monkey-anim" style={closedLidsStyle}>
        <path
          d="M10.5 14.8c.9.8 2.5.8 3.4 0M18.1 14.8c.9.8 2.5.8 3.4 0"
          stroke="#27272A"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      {/* Nose & smile */}
      <circle cx="15" cy="18.5" r="0.65" fill="#52525B" />
      <circle cx="17" cy="18.5" r="0.65" fill="#52525B" />
      <path
        d="M13.8 20.8c.65.6 1.4.9 2.2.9s1.55-.3 2.2-.9"
        stroke="#3F3F46"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Left hand covering left eye when hidden */}
      <g className="monkey-anim" style={leftHandStyle}>
        <path
          d="M7.2 16.5c0-3 1.7-5 4-5 2.1 0 3.5 1.7 3.5 4.4v1.4c0 1.1-.8 1.9-1.9 1.9H9.1c-1.1 0-1.9-.8-1.9-1.9v-.8Z"
          fill="#E8D8C8"
          stroke="#27272A"
          strokeWidth="1.45"
        />
        <path
          d="M9.6 12.2v2.4M11.6 12v2.5"
          stroke="#71717A"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
      </g>

      {/* Right hand covering right eye when hidden */}
      <g className="monkey-anim" style={rightHandStyle}>
        <path
          d="M17.3 15.9c0-2.7 1.4-4.4 3.5-4.4 2.3 0 4 2 4 5v.8c0 1.1-.8 1.9-1.9 1.9h-3.7c-1.1 0-1.9-.8-1.9-1.9v-1.4Z"
          fill="#E8D8C8"
          stroke="#27272A"
          strokeWidth="1.45"
        />
        <path
          d="M20.4 12v2.5M22.4 12.2v2.4"
          stroke="#71717A"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  required = false,
  disabled = false,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-semibold text-zinc-800">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          name={name}
          type={isVisible ? "text" : "password"}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`${INPUT_FIELD_CLASS} mt-0 pr-16`}
        />
        <button
          type="button"
          onClick={() => setIsVisible((current) => !current)}
          disabled={disabled}
          aria-controls={id}
          aria-label={isVisible ? "Hide input text" : "Show input text"}
          aria-pressed={isVisible}
          title={isVisible ? "Hide password" : "Show password"}
          className="absolute inset-y-1.5 right-1.5 inline-flex min-w-[48px] cursor-pointer items-center justify-center rounded-lg border border-[#E6E1D8] bg-[#FAF8F5] px-1.5 text-zinc-700 transition duration-150 hover:border-[#D4CDC0] hover:bg-[#EFECE6] active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MonkeyEyeGlyph isVisible={isVisible} />
        </button>
      </div>
    </div>
  );
}
