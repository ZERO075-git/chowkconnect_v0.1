import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Award, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, jobsApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const JobApplicantsPage = () => {
  const { id } = useParams();
  const toast = useToast();
  const [data, setData] = useState({ job: null, applicants: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await jobsApi.getApplicants(id);
      setData(res.data);
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSelect = async (workerId) => {
    try {
      await jobsApi.selectApplicant(id, workerId);
      toast.success('Worker selected and booking confirmed!');
      load();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  const handleReject = async (workerId) => {
    try {
      await jobsApi.rejectApplicant(id, workerId);
      toast.info('Applicant rejected');
      load();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        to="/hirer/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Jobs
      </Link>

      {data.job && (
        <div className="mt-4">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Applicants: {data.job.title}
          </h1>
          <p className="text-sm text-slate-500">
            Filled {data.job.workersFilled} / {data.job.workersNeeded} • Status: {data.job.status}
          </p>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-32 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : data.applicants.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No applicants yet. Nearby verified workers have been alerted.
          </div>
        ) : (
          data.applicants.map((app) => {
            const wp = app.workerProfile;
            return (
              <div key={app._id} className="card flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {wp?.displayName || 'Worker'}
                    </h2>
                    {wp?.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" /> Verified
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    Proposed: <strong>{formatInr(app.proposedWage || data.job?.wagePerDay)}</strong>
                    /day • <Award className="inline h-4 w-4 text-brand-600" /> Trust Score:{' '}
                    {wp?.trustScore ?? 50}/100
                  </p>
                  {app.note && <p className="mt-1 text-xs text-slate-500">&ldquo;{app.note}&rdquo;</p>}
                </div>

                {app.status === 'APPLIED' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelect(app.worker)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Select
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(app.worker)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
                    >
                      <XCircle className="h-4 w-4" /> Reject
                    </button>
                  </div>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {app.status}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
