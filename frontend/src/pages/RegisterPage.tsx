import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { registerUser } from "../api/auth";
import { ApiError } from "../api/client";
import { AuthLayout } from "../components/AuthLayout";
import { AlertBanner } from "../components/ui/AlertBanner";
import { INPUT_FIELD_CLASS, PRIMARY_BUTTON_CLASS } from "../components/ui/uiClasses";
import { validateEmail, validateRegistrationPassword } from "../utils/format";

export function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const emailError = validateEmail(email);
    if (emailError) {
      setErrorMessage(emailError);
      return;
    }

    const passwordError = validateRegistrationPassword(password, confirmPassword);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    setIsSubmitting(true);
    try {
      await registerUser({
        email: email.trim().toLowerCase(),
        password,
        confirm_password: confirmPassword,
      });
      navigate("/login", {
        replace: true,
        state: {
          registeredMessage: "Account created successfully. Please sign in.",
        },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Registration failed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Sign up to explore upcoming events and manage ticket bookings."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errorMessage ? <AlertBanner tone="error">{errorMessage}</AlertBanner> : null}

        <div>
          <label htmlFor="register-email" className="block text-sm font-semibold text-zinc-800">
            Email address
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={INPUT_FIELD_CLASS}
          />
        </div>

        <div>
          <label htmlFor="register-password" className="block text-sm font-semibold text-zinc-800">
            Password
          </label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters with letters & numbers"
            className={INPUT_FIELD_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-sm font-semibold text-zinc-800"
          >
            Confirm password
          </label>
          <input
            id="register-confirm-password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className={INPUT_FIELD_CLASS}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${PRIMARY_BUTTON_CLASS} w-full`}
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 border-t border-[#EFECE6] pt-5 text-center text-sm text-zinc-600">
        Already have an account?{" "}
        <Link
          to="/login"
          className="font-semibold text-[#D94E28] underline-offset-4 hover:text-[#BF3E1B] hover:underline focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
