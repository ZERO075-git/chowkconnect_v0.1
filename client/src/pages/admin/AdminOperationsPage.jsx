import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, EyeOff } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { adminApi, extractApiErrorMessage } from '../../services/api';
import { formatInr } from '../../utils/format';

const TABS = ['jobs', 'bookings', 'payments', 'ratings', 'audit-logs'];

export const AdminOperationsPage = () => {
  const toast = useToast();
  const [tab, setTab] = useState('jobs');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'jobs') {
        const res = await adminApi.listJobs();
        setRows(res.data.jobs || []);
      } else if (tab === 'bookings') {
        const res = await adminApi.listBookings();
        setRows(res.data.bookings || []);
      } else if (tab === 'payments') {
        const res = await adminApi.listPayments();
        setRows(res.data.payments || []);
      } else if (tab === 'ratings') {
        const res = await adminApi.listRatings();
        setRows(res.data.ratings || []);
      } else {
        const res = await adminApi.listAuditLogs();
        setRows(res.data.logs || []);
      }
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleHideRating = async (rating) => {
    try {
      await adminApi.moderateRating(rating._id, {
        isHidden: !rating.isHidden,
        moderationReason: !rating.isHidden ? 'Hidden by moderator' : 'Restored by moderator',
      });
      toast.success('Rating moderation updated');
      load();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-brand-700" />
          <h1 className="text-2xl font-extrabold">Operations &amp; Audit Logs</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold uppercase ${
                tab === t
                  ? 'bg-brand-700 text-white'
                  : 'border border-slate-200 dark:border-slate-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <div className="card h-32 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : rows.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">No records yet.</div>
        ) : (
          rows.map((item) => (
            <div key={item._id} className="card flex flex-wrap items-center justify-between gap-3 text-sm">
              {tab === 'jobs' && (
                <>
                  <div>
                    <strong>{item.title}</strong> ({item.skill})
                    <p className="text-xs text-slate-500">
                      Hirer: {item.hirer?.name || item.hirer?.phone} • {formatInr(item.wagePerDay)}/day
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-slate-800">
                    {item.status}
                  </span>
                </>
              )}

              {tab === 'bookings' && (
                <>
                  <div>
                    <strong>{item.job?.title || 'Booking'}</strong> • {formatInr(item.totalAmount)}
                    <p className="text-xs text-slate-500">
                      Worker: {item.worker?.phone} • Hirer: {item.hirer?.phone}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-slate-800">
                    {item.status}
                  </span>
                </>
              )}

              {tab === 'payments' && (
                <>
                  <div>
                    <strong>{formatInr(item.amountInr)}</strong> ({item.type})
                    <p className="text-xs text-slate-500">
                      Worker: {item.worker?.phone} • Payment ID: {item.paymentId || 'N/A'}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </>
              )}

              {tab === 'ratings' && (
                <>
                  <div>
                    <strong>{item.score} ★</strong> — {item.comment || 'No comment'}
                    <p className="text-xs text-slate-500">
                      From {item.rater?.phone} to {item.ratee?.phone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleHideRating(item)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>{item.isHidden ? 'Restore' : 'Hide'}</span>
                  </button>
                </>
              )}

              {tab === 'audit-logs' && (
                <>
                  <div>
                    <strong className="font-mono text-xs">{item.action}</strong> ({item.entityType})
                    <p className="text-xs text-slate-500">
                      Actor: {item.actor?.phone || item.actorRole} • ID: {item.entityId}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
