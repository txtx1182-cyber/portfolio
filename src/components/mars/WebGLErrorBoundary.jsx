import { Component } from 'react';
import MarsFallback from './MarsFallback';

export default class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Degrade silently to static Mars globe fallback
  }

  render() {
    if (this.state.hasError) {
      return <MarsFallback label="Mars globe static fallback" />;
    }
    return this.props.children;
  }
}
