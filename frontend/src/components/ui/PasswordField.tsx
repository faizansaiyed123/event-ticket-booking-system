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
      viewBox="0 0 28 28"
      fill="none"
      className="h-7 w-7 shrink-0 overflow-visible"
    >
      {/* Ears */}
      <circle cx="5.2" cy="13.5" r="2.8" fill="#E8D8C8" stroke="#3F3F46" strokeWidth="1.5" />
      <circle cx="5.2" cy="13.5" r="1.2" fill="#D94E28" fillOpacity="0.25" />
      <circle cx="22.8" cy="13.5" r="2.8" fill="#E8D8C8" stroke="#3F3F46" strokeWidth="1.5" />
      <circle cx="22.8" cy="13.5" r="1.2" fill="#D94E28" fillOpacity="0.25" />

      {/* Head */}
      <ellipse cx="14" cy="14" rx="8.6" ry="7.8" fill="#9A6B4C" stroke="#27272A" strokeWidth="1.5" />

      {/* Face mask */}
      <path
        d="M8.5 13c0-2.4 2.4-3.8 5.5-3.8s5.5 1.4 5.5 3.8c0 1.3-.6 2.5-1.5 3.3.3.6.4 1.2.4 1.8 0 1.9-2 3.3-4.4 3.3s-4.4-1.4-4.4-3.3c0-.6.1-1.2.4-1.8-.9-.8-1.5-2-1.5-3.3Z"
        fill="#FAF3EA"
      />

      {/* Open eyes (visible when password is shown) */}
      <g
        className={`origin-center transition-all duration-200 ease-out ${
          isVisible ? "scale-100 opacity-100" : "scale-75 opacity-0"
        }`}
      >
        <path
          d="M9.6 10.6c.7-.5 1.7-.5 2.4 0M16 10.6c.7-.5 1.7-.5 2.4 0"
          stroke="#27272A"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="11" cy="13.2" r="1.8" fill="#FFFFFF" stroke="#27272A" strokeWidth="1.1" />
        <circle cx="17" cy="13.2" r="1.8" fill="#FFFFFF" stroke="#27272A" strokeWidth="1.1" />
        <circle cx="11.1" cy="13.2" r="0.95" fill="#18181B" />
        <circle cx="17.1" cy="13.2" r="0.95" fill="#18181B" />
        <circle cx="11.5" cy="12.75" r="0.35" fill="#FFFFFF" />
        <circle cx="17.5" cy="12.75" r="0.35" fill="#FFFFFF" />
      </g>

      {/* Closed eyes + raised hands covering eyes (visible when password is hidden) */}
      <g
        className={`origin-bottom transition-all duration-200 ease-out ${
          isVisible
            ? "translate-y-2.5 scale-90 opacity-0"
            : "translate-y-0 scale-100 opacity-100"
        }`}
      >
        {/* Left paw */}
        <path
          d="M6.4 15.2c0-2.6 1.5-4.3 3.4-4.3 1.8 0 3 1.4 3 3.8v1.2c0 .9-.7 1.6-1.6 1.6H8c-.9 0-1.6-.7-1.6-1.6v-.7Z"
          fill="#E8D8C8"
          stroke="#27272A"
          strokeWidth="1.4"
        />
        <path
          d="M8.6 11.4v2M10.4 11.3v2.1"
          stroke="#71717A"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Right paw */}
        <path
          d="M15.2 14.7c0-2.4 1.2-3.8 3-3.8 1.9 0 3.4 1.7 3.4 4.3v.7c0 .9-.7 1.6-1.6 1.6h-3.2c-.9 0-1.6-.7-1.6-1.6v-1.2Z"
          fill="#E8D8C8"
          stroke="#27272A"
          strokeWidth="1.4"
        />
        <path
          d="M17.6 11.3v2.1M19.4 11.4v2"
          stroke="#71717A"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </g>

      {/* Nose & smile */}
      <circle cx="13.2" cy="16.4" r="0.55" fill="#52525B" />
      <circle cx="14.8" cy="16.4" r="0.55" fill="#52525B" />
      <path
        d="M12.2 18.4c.55.5 1.15.75 1.8.75s1.25-.25 1.8-.75"
        stroke="#3F3F46"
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
          className="absolute inset-y-1.5 right-1.5 inline-flex min-w-[46px] cursor-pointer items-center justify-center rounded-lg border border-transparent px-1.5 text-zinc-700 transition duration-150 hover:border-[#E6E1D8] hover:bg-[#EFECE6] active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MonkeyEyeGlyph isVisible={isVisible} />
        </button>
      </div>
    </div>
  );
}
