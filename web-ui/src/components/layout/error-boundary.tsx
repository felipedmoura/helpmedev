import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  fallback: (reset: () => void) => ReactNode;
  children: ReactNode;
}

/**
 * Contains render errors to a region (e.g. one tool) so the rest of the page
 * keeps working. Errors are logged locally only; nothing is reported remotely.
 */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  reset = () => {
    this.setState({ error: null });
  };

  override render() {
    return this.state.error ? this.props.fallback(this.reset) : this.props.children;
  }
}
