interface StatusBadgeProps {
  variant: 'confirmed' | 'cancelled' | 'soldout' | 'available' | 'started' | 'category';
  label: string;
}

const VARIANT_CLASSES: Record<StatusBadgeProps['variant'], string> = {
  confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  soldout: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  available: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  started: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  category: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
};

export default function StatusBadge({ variant, label }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${VARIANT_CLASSES[variant]}`}
    >
      {label}
    </span>
  );
}
