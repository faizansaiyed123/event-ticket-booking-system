import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import { AuthLayout } from "../components/AuthLayout";
import { AlertBanner } from "../components/ui/AlertBanner";
import { INPUT_FIELD_CLASS, PRIMARY_BUTTON_CLASS } from "../components/ui/uiClasses";
import { useAuth } from "../context/AuthContext";
import { validateEmail } from "../utils/format";

interface LoginLocationState {
  registeredMessage?: string;
  from?: { pathname?: string };
}

export function LoginPage() {
  const { login, authNotice, clearAuthNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as LoginLocationState | null) ?? null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const infoMessage = locationState?.registeredMessage ?? authNotice ?? null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    clearAuthNotice();

    const emailError = validateEmail(email);
    if (emailError) {
      setErrorMessage(emailError);
      return;
    }

    if (!password.trim()) {
      setErrorMessage("Password is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      });
      const destination = locationState?.from?.pathname || "/";
      navigate(destination, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Sign in failed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in to your account"
      subtitle="Enter your credentials to browse upcoming events."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {infoMessage && !errorMessage ? (
          <AlertBanner tone="success">{infoMessage}</AlertBanner>
        ) : null}

        {errorMessage ? <AlertBanner tone="error">{errorMessage}</AlertBanner> : null}

        <div>
          <label htmlFor="login-email" className="block text-sm font-semibold text-zinc-800">
            Email address
          </label>
          <input
            id="login-email"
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
          <label htmlFor="login-password" className="block text-sm font-semibold text-zinc-800">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className={INPUT_FIELD_CLASS}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${PRIMARY_BUTTON_CLASS} w-full`}
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="mt-6 border-t border-[#EFECE6] pt-5 text-center text-sm text-zinc-600">
        Need an account?{" "}
        <Link
          to="/register"
          className="font-semibold text-[#D94E28] underline-offset-4 hover:text-[#BF3E1B] hover:underline focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
        >
          Create one
        </Link>
      </p>
    </AuthLayout>
  );
}
