import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'error';
}

export function Toast({ toast }: { toast: ToastMessage | null }) {
  if (!toast) return null;
  return (
    <div
      className={`toast${toast.tone === 'error' ? ' toast--error' : ''}`}
      role="status"
      aria-live="polite"
    >
      {toast.tone === 'error' ? (
        <AlertCircle size={17} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={17} aria-hidden="true" />
      )}
      <span>{toast.text}</span>
    </div>
  );
}
