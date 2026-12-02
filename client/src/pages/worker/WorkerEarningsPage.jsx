import { useEffect, useState } from 'react';
import { IndianRupee, TrendingUp, Wallet } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, paymentsApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const WorkerEarningsPage = () => {
  const toast = useToast();
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({ totalEarnedInr: 0, totalEntries: 0, currentBalanceInr: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    paymentsApi
      .getLedger()
      .then((res) => {
        setEntries(res.data.entries || []);
        setSummary(res.data.summary || { totalEarnedInr: 0, totalEntries: 0, currentBalanceInr: 0 });
      })
      .catch((err) => toast.error(extractApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const chartData = [...entries]
    .reverse()
    .slice(-10)
    .map((entry, idx) => ({
      name: new Date(entry.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) || `#${idx + 1}`,
      amount: entry.amountInr,
    }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
        Earnings &amp; Wage Ledger
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Verified wage credits settled via Razorpay UPI webhooks
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Earned</span>
            <Wallet className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {formatInr(summary.totalEarnedInr)}
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Ledger Balance</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {formatInr(summary.currentBalanceInr)}
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Paid Bookings</span>
            <TrendingUp className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {summary.totalEntries}
          </p>
        </div>
      </div>

      {chartData.length > 0 && (
        <div className="mt-6 card">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Recent Wage Credits
          </h2>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="amount" fill="#1d4ed8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="mt-6 card">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Immutable Wage Ledger</h2>
        <div className="mt-4 space-y-3">
          {loading ? (
            <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ) : entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No wage credits recorded yet.
            </p>
          ) : (
            entries.map((e) => (
              <div
                key={e._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{e.description}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(e.createdAt).toLocaleString()} • Payment ID: {e.paymentId || 'N/A'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                    +{formatInr(e.amountInr)}
                  </p>
                  <p className="text-xs text-slate-400">
                    Balance: {formatInr(e.balanceAfterInr)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
