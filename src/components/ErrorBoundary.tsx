import React from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { Btn } from "./ui";

interface Props {
  children: React.ReactNode;
  fallbackTitle?: string;
  onResetRoute?: () => void;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if ((import.meta as any).env?.DEV) {
      console.error("ShopKhata page error:", error, info);
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    const isDev = Boolean((import.meta as any).env?.DEV);
    return (
      <div className="min-h-[320px] flex items-center justify-center p-6">
        <div className="card max-w-md w-full p-6 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-bad-100 text-bad-600 dark:bg-bad-500/15 dark:text-red-300 flex items-center justify-center mx-auto">
            <AlertTriangle size={22} />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg">{this.props.fallbackTitle ?? "Something went wrong on this screen"}</h2>
            <p className="text-xs text-mute dark:text-dmute mt-1.5 leading-relaxed">
              Your saved data is safe. You can retry loading this view, return to the dashboard, or reload the app.
            </p>
            {isDev && (
              <p className="text-[11px] font-mono text-bad-600 dark:text-red-300 bg-bad-100/70 dark:bg-bad-500/10 rounded-lg px-3 py-2 mt-3 break-words">
                {this.state.error.message || "Unexpected rendering error"}
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Btn size="sm" variant="outline" onClick={() => this.setState({ error: null })}>
              <RotateCcw size={13} /> Retry view
            </Btn>
            {this.props.onResetRoute && (
              <Btn size="sm" variant="soft" onClick={() => { this.setState({ error: null }); this.props.onResetRoute?.(); }}>
                <Home size={13} /> Dashboard
              </Btn>
            )}
            <Btn size="sm" onClick={() => window.location.reload()}>
              Reload app
            </Btn>
          </div>
        </div>
      </div>
    );
  }
}
