import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b1120] px-6 text-center">
      <div className="max-w-md">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Access restricted
        </p>
        <h1 className="mt-2 text-2xl font-bold text-white">You do not have access to this page</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Your account role does not include permission to open this area. If you believe this is incorrect, contact your restaurant administrator.
        </p>
        <Link href="/home" className="btn btn-primary mt-7 inline-flex">
          Return to dashboard
        </Link>
      </div>
    </main>
  );
}
