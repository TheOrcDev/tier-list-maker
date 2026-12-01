"use client";

import { Component, type ReactNode } from "react";

import { TierListErrorFallback } from "@/components/tier-list-error-fallback";

type Props = { children: ReactNode };
type State = { hasError: boolean };

export class TierListErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <TierListErrorFallback
          onRetry={() => this.setState({ hasError: false })}
        />
      );
    }
    return this.props.children;
  }
}
