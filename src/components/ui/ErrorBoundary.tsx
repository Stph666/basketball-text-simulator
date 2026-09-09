import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

const ACCENT = '#ff6b35';
const TEXT_PRIMARY = '#f1f5f9';
const TEXT_SECONDARY = '#94a3b8';
const TEXT_MUTED = '#64748b';
const BG_PRIMARY = '#0a0e1a';

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    // 记录错误到控制台，便于排查
    console.error('[ErrorBoundary] 捕获到渲染错误:', error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          background: BG_PRIMARY,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          fontFamily: "'Noto Sans SC', sans-serif",
        }}>
          <div style={{
            maxWidth: 480,
            width: '100%',
            background: 'rgba(15, 18, 30, 0.9)',
            border: `1px solid ${ACCENT}44`,
            borderRadius: 16,
            padding: '32px 28px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🏀</div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 12 }}>
              页面出现了一点小问题
            </h2>
            <p style={{ fontSize: 13, color: TEXT_SECONDARY, marginBottom: 20, lineHeight: 1.6 }}>
              游戏数据没有丢失，点击下方按钮即可继续你的篮球生涯。
            </p>
            {this.state.error && (
              <div style={{
                fontSize: 11,
                color: TEXT_MUTED,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 8,
                padding: '10px 14px',
                marginBottom: 20,
                textAlign: 'left',
                wordBreak: 'break-word',
                maxHeight: 80,
                overflowY: 'auto',
              }}>
                {this.state.error.message}
              </div>
            )}
            <button
              onClick={this.handleReset}
              style={{
                padding: '12px 32px',
                background: ACCENT,
                border: 'none',
                borderRadius: 12,
                color: '#fff',
                fontSize: 15,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: "'Noto Sans SC', sans-serif",
                boxShadow: '0 4px 16px rgba(255, 107, 53, 0.3)',
              }}
            >
              继续游戏
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
