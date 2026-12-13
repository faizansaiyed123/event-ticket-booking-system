import { Component, type ErrorInfo, type ReactNode } from "react";

import { PRIMARY_BUTTON_CLASS, SURFACE_CARD_CLASS } from "./ui/uiClasses";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error handled via fallback UI.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7F5F0] px-4">
          <div
            role="alert"
            className={`${SURFACE_CARD_CLASS} w-full max-w-md border-t-4 border-t-rose-600 p-6 text-center`}
          >
            <h1 className="text-lg font-bold tracking-[-0.015em] text-zinc-900">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              An unexpected error occurred while displaying this page.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className={`${PRIMARY_BUTTON_CLASS} mt-5`}
            >
              Return to Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
