import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Keep the console report for local debugging and error monitoring hooks.
    console.error("CampusMind UI error", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="app-shell grid min-h-screen place-items-center p-6">
        <section className="panel w-full max-w-lg text-center !p-8">
          <span className="page-head__rule mx-auto" aria-hidden="true" />
          <p className="eyebrow justify-center">CampusMind AI</p>
          <h1 className="page-title mt-3">Something went wrong</h1>
          <p className="lede mx-auto mt-2.5">
            The workspace hit an unexpected error. Your session is still safe; reload to continue.
          </p>
          {this.state.error?.message && (
            <pre className="code-block mt-5 overflow-auto text-left normal-case tracking-normal">
              {this.state.error.message}
            </pre>
          )}
          <button
            onClick={() => window.location.reload()}
            className="btn btn-primary btn-lg mt-6"
          >
            Reload workspace
          </button>
        </section>
      </main>
    );
  }
}
