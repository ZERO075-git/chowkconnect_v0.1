import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, ShieldCheck, XCircle } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { adminApi, extractApiErrorMessage } from '../../services/api';
import { formatInr } from '../../utils/format';

const STATUS_TABS = ['PENDING', 'VERIFIED', 'REJECTED', 'UNSUBMITTED'];

export const AdminWorkerVerificationPage = () => {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rejectReasons, setRejectReasons] = useState({});
  const [docPreview, setDocPreview] = useState(null);

  const loadWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listWorkers({ status: statusFilter });
      setWorkers(res.data.workers || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to load workers'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadWorkers();
  }, [loadWorkers]);

  const handleDecision = async (workerId, decision) => {
    const rejectionReason = rejectReasons[workerId]?.trim() || '';
    if (decision === 'REJECTED' && rejectionReason.length < 5) {
      toast.error('Please enter a rejection reason (min 5 characters)');
      return;
    }

    try {
      await adminApi.verifyWorker(workerId, {
        decision,
        ...(decision === 'REJECTED' ? { rejectionReason } : {}),
      });
      toast.success(`Worker ${decision.toLowerCase()}`);
      loadWorkers();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  const handleViewDoc = async (workerId, side) => {
    try {
      const res = await adminApi.fetchIdentityDocumentBlob(workerId, side);
      if (res.type === 'json' && res.data?.data?.signedUrl) {
        window.open(res.data.data.signedUrl, '_blank', 'noopener,noreferrer');
      } else if (res.type === 'blob') {
        setDocPreview({ url: res.url, contentType: res.contentType });
      }
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to load identity document'));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-brand-700" />
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Worker Verification Queue
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                statusFilter === tab
                  ? 'bg-brand-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {docPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="card max-h-[90vh] w-full max-w-2xl overflow-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="font-bold">Private Identity Document Preview</h2>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(docPreview.url);
                  setDocPreview(null);
                }}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Close
              </button>
            </div>
            <div className="mt-4">
              {docPreview.contentType.includes('pdf') ? (
                <iframe src={docPreview.url} title="ID Document" className="h-[65vh] w-full" />
              ) : (
                <img
                  src={docPreview.url}
                  alt="Worker Identity Document"
                  className="mx-auto max-h-[65vh] rounded-xl object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-36 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : workers.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No workers in <strong>{statusFilter}</strong> status.
          </div>
        ) : (
          workers.map((w) => (
            <div key={w._id} className="card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {w.displayName}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {w.user?.phone} • {formatInr(w.dailyRate)}/day • Skills:{' '}
                    {(w.skills || []).join(', ')}
                  </p>
                  {w.identityDocument && (
                    <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      ID: {w.identityDocument.docType} ({w.identityDocument.maskedNumber})
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {w.identityDocument?.frontUrl && (
                    <button
                      type="button"
                      onClick={() => handleViewDoc(w._id, 'front')}
                      className="btn-secondary px-3 py-2 text-xs"
                    >
                      <Eye className="h-4 w-4" />
                      View Front ID
                    </button>
                  )}
                  {w.identityDocument?.backUrl && (
                    <button
                      type="button"
                      onClick={() => handleViewDoc(w._id, 'back')}
                      className="btn-secondary px-3 py-2 text-xs"
                    >
                      <Eye className="h-4 w-4" />
                      View Back ID
                    </button>
                  )}
                </div>
              </div>

              {statusFilter === 'PENDING' && (
                <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Rejection reason (required if rejecting)"
                    value={rejectReasons[w._id] || ''}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({ ...prev, [w._id]: e.target.value }))
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision(w._id, 'VERIFIED')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(w._id, 'REJECTED')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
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
