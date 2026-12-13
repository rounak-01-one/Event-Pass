import { ReactNode } from 'react';

interface AuthShellProps {
  title: string;
  subtitle: string;
  banners?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}

export default function AuthShell({
  title,
  subtitle,
  banners,
  footer,
  children,
}: AuthShellProps) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white">
            ET
          </span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        {banners && <div className="mt-5 space-y-2">{banners}</div>}

        {children}

        <p className="mt-6 text-center text-sm text-slate-600">{footer}</p>
      </div>
    </main>
  );
}
