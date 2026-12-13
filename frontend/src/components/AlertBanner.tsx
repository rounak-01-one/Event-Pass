interface AlertBannerProps {
  variant: 'error' | 'success' | 'warning';
  message: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

const STYLE_MAP: Record<AlertBannerProps['variant'], string> = {
  error: 'border-rose-200 bg-rose-50 text-rose-700',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
};

export default function AlertBanner({
  variant,
  message,
  onDismiss,
  onRetry,
}: AlertBannerProps) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${STYLE_MAP[variant]}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold underline-offset-2 hover:underline cursor-pointer"
        >
          Dismiss
        </button>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}
