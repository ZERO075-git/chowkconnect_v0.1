import { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { adminApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const AdminDashboardPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { lastEvent } = useSocket();
  const [analytics, setAnalytics] = useState(null);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    adminApi.getAnalytics().then((res) => setAnalytics(res.data)).catch(() => {});
    adminApi.getSystemHealth().then((res) => setHealth(res.data)).catch(() => {});
  }, [lastEvent]);

  const ov = analytics?.overview || {};

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {t('admin.dashboardTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Signed in as Admin ({user?.phone})
          </p>
        </div>

        {health && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
              health.ready
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
            }`}
          >
            <Activity className="h-4 w-4" />
            System: {health.status} • Heap {health.process?.heapUsedMb} MB
          </span>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Users</span>
            <Users className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-3xl font-extrabold">{ov.totalUsers ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">
            {ov.verifiedWorkers ?? 0} verified workers • {ov.pendingVerifications ?? 0} pending
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Jobs &amp; Bookings</span>
            <Briefcase className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-3xl font-extrabold">{ov.totalBookings ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">
            {ov.openJobs ?? 0} open jobs • {ov.paidBookings ?? 0} paid
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Wage Volume</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {formatInr(ov.totalWageVolumeInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Settled via UPI ledger</p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Disputes &amp; SOS</span>
            <AlertOctagon className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-rose-600">{ov.openDisputes ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">
            <strong>{ov.openSosAlerts ?? 0}</strong> critical SOS open
          </p>
        </div>
      </div>

      {analytics?.dailyTrend?.length > 0 && (
        <div className="mt-6 card">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            7-Day Booking Volume (INR)
          </h2>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dailyTrend}>
                <XAxis dataKey="date" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="volumeInr" fill="#1d4ed8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/workers" className="card flex items-center gap-3 hover:border-brand-400">
          <ShieldCheck className="h-8 w-8 shrink-0 text-brand-700" />
          <div>
            <h2 className="font-bold">{t('admin.workerVerification')}</h2>
            <p className="text-xs text-slate-500">Verify worker IDs</p>
          </div>
        </Link>

        <Link to="/admin/disputes" className="card flex items-center gap-3 hover:border-rose-400">
          <AlertOctagon className="h-8 w-8 shrink-0 text-rose-600" />
          <div>
            <h2 className="font-bold">Disputes &amp; SOS</h2>
            <p className="text-xs text-slate-500">Resolve reports &amp; emergencies</p>
          </div>
        </Link>

        <Link to="/admin/users" className="card flex items-center gap-3 hover:border-brand-400">
          <Users className="h-8 w-8 shrink-0 text-brand-700" />
          <div>
            <h2 className="font-bold">User Management</h2>
            <p className="text-xs text-slate-500">Search, block &amp; unblock</p>
          </div>
        </Link>

        <Link to="/admin/operations" className="card flex items-center gap-3 hover:border-brand-400">
          <ClipboardList className="h-8 w-8 shrink-0 text-emerald-600" />
          <div>
            <h2 className="font-bold">Monitor &amp; Audit Logs</h2>
            <p className="text-xs text-slate-500">Jobs, bookings, payments, audits</p>
          </div>
        </Link>
      </div>

      {health && (
        <div className="mt-6 card">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Infrastructure &amp; Integrations
          </h3>
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />
              MongoDB: {health.dependencies?.mongodb?.state}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
              Redis: {health.dependencies?.redis?.state}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
              SMS: {health.dependencies?.integrations?.sms?.provider}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
              Payments: {health.dependencies?.integrations?.payments?.provider}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
