import { Component } from "react";
import { RefreshCw } from "lucide-react";

/**
 * Catches a page that fails to load or render, so the shell and navigation keep working.
 * Moving to another page (`resetKey` changes) clears the error.
 */
export class RouteErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  componentDidCatch(error) {
    console.error("Page failed:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-base font-bold text-slate-900">Couldn't load this page</h1>
        <p className="mt-1 text-sm text-slate-500">{this.state.error.message || "Something went wrong."}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 inline-flex items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="size-4" />
          Reload
        </button>
      </div>
    );
  }
}
