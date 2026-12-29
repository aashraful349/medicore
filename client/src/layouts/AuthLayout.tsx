import { Activity, Building2, FlaskConical, ShieldCheck, Zap } from 'lucide-react';
import { Outlet } from 'react-router-dom';

const HIGHLIGHTS = [
  {
    icon: <Building2 className="h-4 w-4" />,
    title: 'Multi-branch operations',
    desc: 'Centralized patient records with branch-scoped schedules, queues, and billing.',
  },
  {
    icon: <Zap className="h-4 w-4" />,
    title: 'Real-time queue telemetry',
    desc: 'Atomic serial token generation with live status updates and wait estimates.',
  },
  {
    icon: <FlaskConical className="h-4 w-4" />,
    title: 'End-to-end diagnostics',
    desc: 'Sample tracking, technician results, reviewer approval, and patient publishing.',
  },
  {
    icon: <ShieldCheck className="h-4 w-4" />,
    title: 'Role & audit security',
    desc: 'Six granular roles, HTTP-only rotated tokens, and immutable activity logs.',
  },
];

export function AuthLayout() {
  return (
    <div className="flex min-h-screen bg-[#f4f7f9]">
      {/* Left Brand Panel (Desktop) */}
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-[#0c1f26] p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-teal-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/30">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-lg font-bold tracking-tight text-white">MediCore</p>
            <p className="text-xs font-medium text-teal-300/90">Healthcare Platform</p>
          </div>
        </div>

        <div className="relative max-w-md space-y-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-300">
              Clinical &amp; Diagnostic Suite
            </p>
            <h1 className="mt-3 font-display text-3xl leading-tight font-bold tracking-tight text-white">
              Precision operations for modern healthcare centers.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Unify reception, physician consultations, laboratory reviews, billing, and analytics
              in one fast, role-aware workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3.5 rounded-xl bg-white/[0.04] p-3.5 ring-1 ring-white/[0.07]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300">
                  {item.icon}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-300/90">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          © {new Date().getFullYear()} MediCore Healthcare Systems
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Activity className="h-6 w-6" />
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900">
              MediCore
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Healthcare &amp; Diagnostic Center Management
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
