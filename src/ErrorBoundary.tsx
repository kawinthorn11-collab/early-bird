import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  resetKey?: string;
  scope?: 'app' | 'page';
};

type State = {
  error: Error | null;
};

function isChunkError(error: Error): boolean {
  const msg = `${error.name} ${error.message}`;
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg);
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  private retry = () => {
    this.setState({ error: null });
  };

  private reload = () => {
    location.reload();
  };

  private goHome = () => {
    this.setState({ error: null });
    if (location.hash && location.hash !== '#/' && location.hash !== '#') {
      location.hash = '/';
    }
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const chunk = isChunkError(error);
    return (
      <section className="eb-error-boundary eb-paper" role="alert">
        <h2>{chunk ? 'หน้านี้มีการอัปเดตหรือโหลดไฟล์ไม่สำเร็จ' : 'เกิดข้อผิดพลาดระหว่างเปิดหน้านี้'}</h2>
        <p>
          {chunk
            ? 'ลองรีโหลดหน้าเพื่อรับเวอร์ชันล่าสุด หรือตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง ความคืบหน้าของคุณยังอยู่ครบ'
            : 'ความคืบหน้าของคุณยังปลอดภัยอยู่ ลองเปิดใหม่อีกครั้งหรือกลับไปที่หน้าวันนี้ได้เลย'}
        </p>
        <div className="eb-actions">
          <button type="button" className="eb-primary" onClick={chunk ? this.reload : this.retry}>
            {chunk ? 'รีโหลดหน้า' : 'ลองใหม่'}
          </button>
          {!chunk && (
            <button type="button" className="eb-tool" onClick={this.reload}>
              รีโหลดหน้า
            </button>
          )}
          {this.props.scope !== 'app' && (
            <button type="button" className="eb-link" onClick={this.goHome}>
              กลับหน้าวันนี้
            </button>
          )}
        </div>
      </section>
    );
  }
}
