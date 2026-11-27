import { Component } from "react";
import { reportError } from "../utils/reportError.js";

// Shows a recovery screen instead of a blank page when a page crashes while rendering.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error:", error, info.componentStack);
    reportError(error, `${window.location.pathname} (screen crash)`);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Health Saathi</p>
        <h1 className="mt-3 text-3xl font-bold text-slate-950">Something went wrong</h1>
        <p className="mt-2 max-w-md text-slate-600">
          This page could not be displayed. Reload to try again, or go back to the home page.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
          >
            Reload
          </button>
          <a href="/" className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-white">
            Home
          </a>
        </div>
      </main>
    );
  }
}

export default ErrorBoundary;
