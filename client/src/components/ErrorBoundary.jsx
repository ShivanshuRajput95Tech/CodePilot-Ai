import React from 'react';

// Prevents a render error in one view from taking down the whole application.
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return <div className="auth-wrap"><div className="auth-card">
        <h1>Something went wrong</h1>
        <p className="muted">{this.state.error.message || 'Unexpected UI error.'}</p>
        <button className="primary full" style={{ marginTop: 20 }} onClick={() => this.setState({ error: null })}>Try again</button>
      </div></div>;
    }
    return this.props.children;
  }
}
