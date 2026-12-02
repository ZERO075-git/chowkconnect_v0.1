import { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, XCircle } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { adminApi, extractApiErrorMessage } from '../../services/api';

export const AdminDisputesPage = () => {
  const toast = useToast();
  const { lastEvent } = useSocket();
  const [disputes, setDisputes] = useState([]);
  const [statusFilter, setStatusFilter] = useState('OPEN');
  const [sosOnly, setSosOnly] = useState(false);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listDisputes({
        status: statusFilter,
        ...(sosOnly ? { isSos: 'true' } : {}),
      });
      setDisputes(res.data.disputes || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, sosOnly, toast]);

  useEffect(() => {
    load();
  }, [load, lastEvent]);

  const handleResolve = async (id, status) => {
    const resolutionNote = (notes[id] || '').trim();
    if (resolutionNote.length < 3) {
      toast.error('Enter a resolution note before updating');
      return;
    }
    try {
      await adminApi.resolveDispute(id, { status, resolutionNote });
      toast.success(`Dispute marked ${status}`);
      load();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <AlertOctagon className="h-6 w-6 text-rose-600" />
          <h1 className="text-2xl font-extrabold">Disputes &amp; SOS Reports</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSosOnly((v) => !v)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
              sosOnly
                ? 'bg-rose-600 text-white'
                : 'border border-slate-200 dark:border-slate-800'
            }`}
          >
            SOS Only
          </button>
          {['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-2 text-xs font-bold ${
                statusFilter === st
                  ? 'bg-brand-700 text-white'
                  : 'border border-slate-200 dark:border-slate-800'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-32 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : disputes.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No disputes in {statusFilter} status.
          </div>
        ) : (
          disputes.map((d) => (
            <div
              key={d._id}
              className={`card space-y-3 ${d.isSos ? 'border-rose-300 bg-rose-50/40 dark:border-rose-900' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    {d.isSos && (
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        CRITICAL SOS
                      </span>
                    )}
                    <h2 className="font-bold text-slate-900 dark:text-white">{d.title}</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Reporter: {d.reporter?.name || d.reporter?.phone} ({d.reporterRole}) • Type:{' '}
                    {d.type}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-slate-800">
                  {d.status}
                </span>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300">{d.description}</p>

              {['OPEN', 'UNDER_REVIEW'].includes(d.status) && (
                <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800 sm:flex-row">
                  <input
                    type="text"
                    placeholder="Admin resolution note..."
                    value={notes[d._id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [d._id]: e.target.value }))}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolve(d._id, 'RESOLVED')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolve(d._id, 'REJECTED')}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      <XCircle className="h-4 w-4" /> Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
