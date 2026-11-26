import { Component } from "react";

export default class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("CAMPUS interface error:", error);
  }

  render() {
    if (this.state.hasError) {
      return <main className="flex min-h-screen items-center justify-center bg-campus-paper px-5 py-12"><section className="max-w-md rounded-[28px] border border-slate-200 bg-white p-7 text-center shadow-lg"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">!</span><h1 className="mt-4 text-2xl font-bold">That didn’t load as expected</h1><p className="mt-2 text-sm leading-6 text-slate-500">The page hit a snag. Refresh CAMPUS to try again.</p><button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-full bg-campus-ink px-5 py-2.5 text-sm font-bold text-white">Refresh page</button></section></main>;
    }
    return this.props.children;
  }
}
