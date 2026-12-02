import { useCallback, useEffect, useState } from 'react';
import { PlusCircle, Users, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, jobsApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const ManageJobsPage = () => {
  const toast = useToast();
  const { lastEvent } = useSocket();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await jobsApi.getMine();
      setJobs(res.data.jobs || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs, lastEvent]);

  const handleCancel = async (jobId) => {
    try {
      await jobsApi.cancel(jobId, 'Cancelled by hirer');
      toast.success('Job cancelled');
      loadJobs();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Manage Posted Jobs</h1>
        <Link to="/hirer/post-job" className="btn-primary text-sm">
          <PlusCircle className="h-4 w-4" />
          <span>Post New Job</span>
        </Link>
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-36 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : jobs.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No jobs posted yet. Click &ldquo;Post New Job&rdquo; to find verified workers nearby.
          </div>
        ) : (
          jobs.map((job) => (
            <div key={job._id} className="card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                    {job.status}
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                    {job.title}
                  </h2>
                  <p className="text-sm capitalize text-slate-500">
                    {job.skill} • {formatInr(job.wagePerDay)}/day • {job.workersFilled}/
                    {job.workersNeeded} filled • {job.acceptanceMode}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/hirer/jobs/${job._id}/applicants`}
                    className="btn-secondary px-3.5 py-2 text-xs"
                  >
                    <Users className="h-4 w-4" />
                    <span>Applicants ({job.applications?.length || 0})</span>
                  </Link>

                  {['OPEN', 'FILLED'].includes(job.status) && (
                    <button
                      type="button"
                      onClick={() => handleCancel(job._id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
