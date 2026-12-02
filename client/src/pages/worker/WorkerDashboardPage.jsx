import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Award,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileBadge,
  MapPin,
  MessageCircle,
  Power,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  UserCog,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, workerApi } from '../../services/api';
import { formatInr } from '../../utils/format';

const STATUS_BADGE = {
  VERIFIED: {
    label: 'Verified Worker',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    icon: ShieldCheck,
  },
  PENDING: {
    label: 'Verification Pending',
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    icon: Clock,
  },
  REJECTED: {
    label: 'Verification Rejected',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    icon: AlertTriangle,
  },
  UNSUBMITTED: {
    label: 'ID Not Uploaded',
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    icon: FileBadge,
  },
};

export const WorkerDashboardPage = () => {
  const { t } = useTranslation();
  const { user, profile, setProfile } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(!profile);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    let active = true;
    workerApi
      .getMe()
      .then((res) => {
        if (active) setProfile(res.data.profile);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setProfile]);

  const handleToggleAvailability = async () => {
    if (!profile) return;
    setToggling(true);
    try {
      const res = await workerApi.toggleAvailability(!profile.isAvailable);
      setProfile(res.data.profile);
      toast.success(
        res.data.profile.isAvailable ? 'Marked as Available for work' : 'Marked as Unavailable'
      );
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-10 w-60 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  const verification = STATUS_BADGE[profile?.verificationStatus || 'UNSUBMITTED'];
  const StatusIcon = verification.icon;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {t('worker.dashboardTitle')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {user?.name || user?.email || user?.phone} • {user?.email || user?.phone}
          </p>
        </div>

        {profile && (
          <button
            type="button"
            onClick={handleToggleAvailability}
            disabled={toggling}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition ${
              profile.isAvailable
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Power className="h-4 w-4" />
            <span>
              {profile.isAvailable ? t('worker.availableNow') : t('worker.unavailableNow')}
            </span>
          </button>
        )}
      </div>

      {!profile ? (
        <div className="mt-6 card border-brand-200 bg-brand-50/70 p-6 dark:border-brand-800 dark:bg-brand-950/30">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Complete your Worker Profile to start getting nearby jobs
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Add your skills, daily wage rate, and work location so households and contractors can
            find you.
          </p>
          <Link to="/worker/profile" className="btn-primary mt-4 inline-flex">
            <UserCog className="h-5 w-5" />
            <span>{t('worker.editProfile')}</span>
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('worker.verification')}
                </span>
                <StatusIcon className="h-5 w-5 text-brand-700 dark:text-brand-400" />
              </div>
              <div className="mt-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${verification.cls}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {verification.label}
                </span>
              </div>
              {profile.rejectionReason && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                  Reason: {profile.rejectionReason}
                </p>
              )}
            </div>

            <div className="card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('worker.trustScore')}
                </span>
                <Award className="h-5 w-5 text-brand-700 dark:text-brand-400" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                {profile.trustScore ?? 50}
                <span className="text-sm font-medium text-slate-400"> / 100</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Daily Rate: <strong>{formatInr(profile.dailyRate)}</strong> / day
              </p>
            </div>

            <div className="card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Skills &amp; Radius
                </span>
                <MapPin className="h-5 w-5 text-brand-700 dark:text-brand-400" />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(profile.skills || []).map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold capitalize text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {profile.locality?.area || profile.locality?.city || 'Location set'} •{' '}
                {profile.workingRadiusKm} km radius
              </p>
              {profile.badges?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {profile.badges.map((b) => (
                    <span
                      key={b}
                      className="rounded-full bg-[#FFCA20]/25 px-2 py-0.5 text-[10px] font-bold text-[#141414] dark:text-[#FFCA20]"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Link
              to="/worker/jobs"
              className="card flex items-center gap-4 border-brand-200 bg-brand-50/50 transition hover:border-brand-500 dark:border-brand-900 dark:bg-brand-950/20"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-700 text-white">
                <Search className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Find Nearby Jobs</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Browse open 5–20 km jobs and accept or apply in one tap
                </p>
              </div>
            </Link>

            <Link
              to="/worker/applications"
              className="card flex items-center gap-4 transition hover:border-brand-400"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Briefcase className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">My Applications</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Track submitted applications and selection status
                </p>
              </div>
            </Link>

            <Link
              to="/worker/bookings"
              className="card flex items-center gap-4 transition hover:border-brand-400"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CalendarCheck className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Active Bookings &amp; OTPs
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Verify Start &amp; End OTPs for attendance proof
                </p>
              </div>
            </Link>

            <Link
              to="/worker/earnings"
              className="card flex items-center gap-4 transition hover:border-brand-400"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                <Wallet className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Earnings &amp; Wage Ledger
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  View UPI wage settlements and balance history
                </p>
              </div>
            </Link>

            <Link
              to="/worker/profile"
              className="card flex items-center gap-4 transition hover:border-brand-400"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <UserCog className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  {t('worker.editProfile')}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Update skills, daily wage, photo, and GPS location
                </p>
              </div>
            </Link>

            <Link
              to="/worker/verification"
              className="card flex items-center gap-4 transition hover:border-brand-400"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <FileBadge className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  {t('worker.uploadId')}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Submit Aadhaar, e-Shram, PAN, or Voter ID for verified badge
                </p>
              </div>
            </Link>

            <Link
              to="/ratings"
              className="card flex items-center gap-4 transition hover:border-brand-400"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                <Star className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Ratings &amp; Reviews</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Rate hirers after payment and view your feedback
                </p>
              </div>
            </Link>

            <Link
              to="/chat"
              className="card flex items-center gap-4 transition hover:border-[#FFCA20]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFCA20]/20 text-[#CA8A04]">
                <MessageCircle className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Direct Chat</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Talk to customers &amp; other fellow workers directly
                </p>
              </div>
            </Link>

            <Link
              to="/worker/id-card"
              className="card flex items-center gap-4 transition hover:border-[#FFCA20]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                <QrCode className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Digital QR ID Card</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Show scannable verified badge &amp; LinkedIn experience
                </p>
              </div>
            </Link>

            <Link
              to="/shops"
              className="card flex items-center gap-4 transition hover:border-[#FFCA20]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Store className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Nearby Material Shops</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Check tool prices, stock availability &amp; shop locations
                </p>
              </div>
            </Link>

            <Link
              to="/disputes"
              className="card flex items-center gap-4 border-rose-200 transition hover:border-rose-400 dark:border-rose-900"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                <ShieldAlert className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">SOS &amp; Disputes</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Emergency safety alert &amp; wage dispute reporting
                </p>
              </div>
            </Link>
          </div>
        </>
      )}
    </div>
  );
};
