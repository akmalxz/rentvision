import { TriangleAlert, RotateCw } from 'lucide-react';

export default function ErrorBanner({ message, onRetry, className = '' }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg p-3 text-sm ${className}`}
    >
      <TriangleAlert size={18} className="shrink-0 mt-0.5" />
      <p className="flex-1">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-1 font-semibold text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-red-200"
        >
          <RotateCw size={14} /> Retry
        </button>
      )}
    </div>
  );
}