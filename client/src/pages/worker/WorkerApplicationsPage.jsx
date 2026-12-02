import { useEffect, useState } from 'react';
import { Briefcase, Calendar, MapPin } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, jobsApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const WorkerApplicationsPage = () => {
  const toast = useToast();
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    jobsApi
      .getMyApplications()
      .then((res) => setApps(res.data.applications || []))
      .catch((err) => toast.error(extractApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2.5">
        <Briefcase className="h-6 w-6 text-brand-700" />
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          My Job Applications
        </h1>
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-32 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : apps.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            You have not applied to or accepted any jobs yet.
          </div>
        ) : (
          apps.map((item) => (
            <div key={item.jobId} className="card flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</h2>
                <p className="text-sm capitalize text-slate-500">
                  {item.skill} • {formatInr(item.wagePerDay)}/day • {item.durationDays} day(s)
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(item.workDate).toLocaleDateString()}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {item.address?.area || 'Site'} {item.address?.city || ''}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                  Application: {item.application?.status}
                </span>
                <p className="mt-1 text-xs text-slate-400">Job Status: {item.jobStatus}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
