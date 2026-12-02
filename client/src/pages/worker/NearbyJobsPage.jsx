import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  List,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Send,
  Share2,
  Volume2,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NearbyRadarMap } from '../../components/NearbyRadarMap';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, jobsApi } from '../../services/api';
import { formatInr } from '../../utils/format';

const SKILLS = ['', 'mason', 'painter', 'electrician', 'plumber', 'carpenter', 'helper', 'cleaner', 'welder', 'tiler', 'driver'];

export const NearbyJobsPage = () => {
  const toast = useToast();
  const { lastEvent } = useSocket();
  const [radiusKm, setRadiusKm] = useState(10);
  const [skill, setSkill] = useState('');
  const [jobs, setJobs] = useState([]);
  const [isVerifiedWorker, setIsVerifiedWorker] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busyJobId, setBusyJobId] = useState(null);
  const [viewMode, setViewMode] = useState('list');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await jobsApi.getNearby({
        radiusKm,
        ...(skill ? { skill } : {}),
      });
      setJobs(res.data.jobs || []);
      setIsVerifiedWorker(Boolean(res.data.isVerifiedWorker));
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to load nearby jobs'));
    } finally {
      setLoading(false);
    }
  }, [radiusKm, skill, toast]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs, lastEvent]);

  const speakJob = (job) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const text = `${job.title}. Wage ${job.wagePerDay} rupees per day. Distance ${job.distanceKm} kilometers for ${job.durationDays} days.`;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    window.speechSynthesis.speak(utterance);
  };

  const handleInstantAccept = async (jobId) => {
    setBusyJobId(jobId);
    try {
      await jobsApi.accept(jobId);
      toast.success('Job accepted! Booking confirmed.');
      loadJobs();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not accept job'));
    } finally {
      setBusyJobId(null);
    }
  };

  const handleApply = async (jobId) => {
    setBusyJobId(jobId);
    try {
      await jobsApi.apply(jobId, { note: 'Available and ready to work' });
      toast.success('Application sent to hirer!');
      loadJobs();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not submit application'));
    } finally {
      setBusyJobId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Nearby Jobs
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live work matched to your location and skills
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[5, 10, 20].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadiusKm(r)}
              className={`min-h-[42px] rounded-xl px-3.5 py-2 text-sm font-bold ${
                radiusKm === r
                  ? 'bg-brand-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {r} km
            </button>
          ))}

          <select
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold capitalize dark:border-slate-800 dark:bg-slate-900"
          >
            {SKILLS.map((s) => (
              <option key={s || 'all'} value={s}>
                {s ? s : 'My Skills'}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                viewMode === 'list' ? 'bg-[#FFCA20] text-[#141414]' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                viewMode === 'map' ? 'bg-[#FFCA20] text-[#141414]' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'map' && !loading && (
        <div className="mt-5">
          <NearbyRadarMap
            centerLat={jobs[0]?.location?.coordinates?.[1] ?? 28.6139}
            centerLng={jobs[0]?.location?.coordinates?.[0] ?? 77.209}
            radiusKm={radiusKm}
            markers={jobs.map((j) => ({
              id: j._id,
              lat: j.location?.coordinates?.[1] ?? 28.6139,
              lng: j.location?.coordinates?.[0] ?? 77.209,
              title: j.title,
              subtitle: `${j.skill} • ${j.distanceKm} km away`,
              meta: `₹${j.wagePerDay}/day • ${j.durationDays} day(s)`,
            }))}
            height="360px"
          />
        </div>
      )}

      {!isVerifiedWorker && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              Complete ID verification so you can accept or apply to verified jobs.
            </span>
          </div>
          <Link to="/worker/verification" className="font-bold underline">
            Verify ID Now
          </Link>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-40 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : jobs.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No open jobs found within {radiusKm} km. Try increasing the radius to 20 km.
          </div>
        ) : (
          jobs.map((job) => (
            <article key={job._id} className="card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold capitalize text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                      {job.skill}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {job.distanceKm} km away
                    </span>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {job.acceptanceMode === 'FIRST_ACCEPT_WINS'
                        ? 'Instant Accept'
                        : 'Hirer Picks'}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
                    {job.title}
                  </h2>
                  {job.description && (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {job.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <p className="text-2xl font-extrabold text-brand-700 dark:text-brand-400">
                      {formatInr(job.wagePerDay)}
                    </p>
                    <p className="text-xs text-slate-500">per day • {job.durationDays} day(s)</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJob(job)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-brand-700 dark:border-slate-800 dark:bg-slate-900"
                    aria-label="Listen to job details"
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {new Date(job.workDate).toLocaleDateString()} ({job.startTimeSlot})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {job.address?.area || 'Nearby'}
                    {job.address?.city ? `, ${job.address.city}` : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(job.hirer?._id || job.hirer) && (
                    <Link
                      to={`/chat?userId=${job.hirer?._id || job.hirer}`}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#FFCA20] dark:border-slate-700 dark:text-slate-200"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[#CA8A04]" />
                      Ask Customer
                    </Link>
                  )}
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Job on ChowkConnect: ${job.title} (${job.skill}) at ₹${job.wagePerDay}/day near ${job.address?.area || 'you'}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-emerald-700 hover:border-emerald-400 dark:border-slate-700 dark:text-emerald-300"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>

                  {job.myApplicationStatus ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Status: {job.myApplicationStatus}
                    </span>
                  ) : job.acceptanceMode === 'FIRST_ACCEPT_WINS' ? (
                    <button
                      type="button"
                      disabled={!job.canRespond || busyJobId === job._id}
                      onClick={() => handleInstantAccept(job._id)}
                      className="btn-primary min-h-[46px] px-5 py-2 text-sm"
                    >
                      <Zap className="h-4 w-4" />
                      <span>{busyJobId === job._id ? 'Confirming...' : 'Accept Job Now'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!job.canRespond || busyJobId === job._id}
                      onClick={() => handleApply(job._id)}
                      className="btn-primary min-h-[46px] px-5 py-2 text-sm"
                    >
                      <Send className="h-4 w-4" />
                      <span>{busyJobId === job._id ? 'Applying...' : 'Apply for Job'}</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
