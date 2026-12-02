import { useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, paymentsApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const PaymentHistoryPage = () => {
  const toast = useToast();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    paymentsApi
      .getHistory()
      .then((res) => setPayments(res.data.payments || []))
      .catch((err) => toast.error(extractApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2.5">
        <Receipt className="h-6 w-6 text-brand-700" />
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Payment History</h1>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <div className="card h-28 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : payments.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No booking payments found.
          </div>
        ) : (
          payments.map((p) => (
            <div key={p.bookingId} className="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">{p.jobTitle}</h2>
                <p className="text-xs text-slate-500">
                  Worker: {p.workerName} • {new Date(p.workDate).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {formatInr(p.totalAmount)}
                </p>
                <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {p.payment?.status || p.bookingStatus}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
