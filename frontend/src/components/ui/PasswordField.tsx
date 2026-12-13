import { useState, type ChangeEvent } from "react";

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

function MonkeyEyeGlyph({ isVisible }: { isVisible: boolean }) {
  return (
    <svg
      aria-hidden="true"
      data-monkey-state={isVisible ? "visible" : "hidden"}
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5 shrink-0"
    >
      {/* Ears */}
      <circle cx="4.5" cy="11.5" r="2.2" fill="#F3E5D8" stroke="#52525B" strokeWidth="1.4" />
      <circle cx="19.5" cy="11.5" r="2.2" fill="#F3E5D8" stroke="#52525B" strokeWidth="1.4" />
      {/* Head */}
      <ellipse cx="12" cy="12" rx="7.2" ry="6.6" fill="#FAF8F5" stroke="#27272A" strokeWidth="1.5" />
      {/* Face mask */}
      <path
        d="M7.5 11.2c0-2 2-3.2 4.5-3.2s4.5 1.2 4.5 3.2c0 1.2-.5 2.2-1.2 2.8.2.5.3 1 .3 1.5 0 1.6-1.6 2.8-3.6 2.8s-3.6-1.2-3.6-2.8c0-.5.1-1 .3-1.5-.7-.6-1.2-1.6-1.2-2.8Z"
        fill="#EFE6DA"
      />
      {/* Eyes */}
      {isVisible ? (
        <g className="transition-opacity duration-150">
          <circle cx="9.6" cy="11.2" r="1.15" fill="#18181B" />
          <circle cx="14.4" cy="11.2" r="1.15" fill="#18181B" />
          <circle cx="9.95" cy="10.85" r="0.35" fill="#FFFFFF" />
          <circle cx="14.75" cy="10.85" r="0.35" fill="#FFFFFF" />
        </g>
      ) : (
        <g>
          {/* Covered / closed eyes with subtle paws */}
          <path
            d="M8.3 11.4c.7-.7 1.9-.7 2.6 0M13.1 11.4c.7-.7 1.9-.7 2.6 0"
            stroke="#52525B"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <rect
            x="7.1"
            y="9.4"
            width="4.1"
            height="3.4"
            rx="1.7"
            fill="#D94E28"
            fillOpacity="0.18"
            stroke="#D94E28"
            strokeWidth="1.3"
          />
          <rect
            x="12.8"
            y="9.4"
            width="4.1"
            height="3.4"
            rx="1.7"
            fill="#D94E28"
            fillOpacity="0.18"
            stroke="#D94E28"
            strokeWidth="1.3"
          />
        </g>
      )}
      {/* Smile */}
      <path
        d="M10.4 15.2c.5.45 1.05.65 1.6.65s1.1-.2 1.6-.65"
        stroke="#52525B"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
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
          className={`${INPUT_FIELD_CLASS} mt-0 pr-14`}
        />
        <button
          type="button"
          onClick={() => setIsVisible((current) => !current)}
          disabled={disabled}
          aria-controls={id}
          aria-label={isVisible ? "Hide input text" : "Show input text"}
          aria-pressed={isVisible}
          title={isVisible ? "Hide password" : "Show password"}
          className="absolute inset-y-1.5 right-1.5 inline-flex min-w-[44px] cursor-pointer items-center justify-center rounded-lg px-2 text-zinc-600 transition duration-150 hover:bg-[#EFECE6] hover:text-zinc-900 active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MonkeyEyeGlyph isVisible={isVisible} />
        </button>
      </div>
    </div>
  );
}
