import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Heart,
  MapPin,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { hirerApi, workerApi } from '../services/api';

export const PublicWorkerProfilePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [worker, setWorker] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadWorker = useCallback(async () => {
    setLoading(true);
    try {
      let profile = null;
      if (isAuthenticated) {
        const res = await workerApi.getPublicById(id);
        profile = res.data.worker;
        if (user?.role === 'hirer' && profile?.userId) {
          try {
            const favRes = await hirerApi.getFavorites();
            const favs = favRes.data.favorites || [];
            setIsFavorite(favs.some((f) => String(f.workerUserId) === String(profile.userId)));
          } catch {
            // Non-blocking
          }
        }
      } else {
        const res = await workerApi.verifyCard(id);
        profile = res.data.card;
      }
      setWorker(profile);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load worker profile.');
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated, user?.role, toast]);

  useEffect(() => {
    loadWorker();
  }, [loadWorker]);

  const handleToggleFavorite = async () => {
    const workerUserId = worker?.userId || worker?.user?._id;
    if (!workerUserId) return;
    try {
      if (isFavorite) {
        await hirerApi.removeFavorite(workerUserId);
        setIsFavorite(false);
        toast.info('Removed from favorite workers.');
      } else {
        await hirerApi.addFavorite(workerUserId);
        setIsFavorite(true);
        toast.success('Saved to your favorite workers!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update favorite status.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-neutral-500">
        Loading worker profile...
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-base font-bold text-[#141414] dark:text-white">Worker profile not found.</p>
        <Link to="/" className="cc-btn-primary mt-4 inline-flex px-5 py-2.5 text-sm">
          Go Home
        </Link>
      </div>
    );
  }

  const workerUserId = worker.userId || worker.user?._id || worker.id;
  const isVerified = worker.verificationStatus === 'verified' || worker.isVerified;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      {/* LinkedIn-style Banner & Header Card */}
      <div className="cc-card overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-[#141414] via-[#262626] to-[#CA8A04]" />
        <div className="px-6 pb-6">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              {worker.profileImage ? (
                <img
                  src={worker.profileImage}
                  alt={worker.displayName}
                  className="h-24 w-24 rounded-2xl border-4 border-white object-cover shadow-md dark:border-[#141414]"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-[#FFCA20] font-display text-3xl font-extrabold text-[#141414] shadow-md dark:border-[#141414]">
                  {worker.displayName?.charAt(0)?.toUpperCase() || 'W'}
                </div>
              )}
              <div className="pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold text-[#141414] dark:text-white">
                    {worker.displayName}
                  </h1>
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      ID Verified
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                  {worker.headline ||
                    `${worker.skills?.map((s) => s.toUpperCase()).join(' • ') || 'Skilled Specialist'}`}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
                  <MapPin className="h-3.5 w-3.5 text-[#CA8A04]" />
                  {worker.locality?.area || worker.locality?.city || 'Local Service Area'}
                  {worker.experienceYears ? ` • ${worker.experienceYears} yrs experience` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => navigate(`/chat?userId=${workerUserId}`)}
                  className="cc-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
                >
                  <MessageCircle className="h-4 w-4 text-[#CA8A04]" />
                  Message
                </button>
              )}
              {user?.role === 'hirer' && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleFavorite}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                      isFavorite
                        ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-[#FFCA20] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                    {isFavorite ? 'Saved' : 'Save Worker'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/hirer/post-job?invite=${workerUserId}&name=${encodeURIComponent(worker.displayName)}`
                      )
                    }
                    className="cc-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
                  >
                    <Briefcase className="h-4 w-4" />
                    Direct Hire Invite
                  </button>
                </>
              )}
              <Link
                to={`/verify-card/${worker.id || worker.profileId || id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-bold text-neutral-700 hover:border-[#FFCA20] dark:border-neutral-700 dark:text-neutral-200"
              >
                <QrCode className="h-4 w-4" />
                Digital ID
              </Link>
            </div>
          </div>

          {/* Stats strip */}
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800 sm:grid-cols-4">
            <div>
              <p className="text-xs text-neutral-500">Daily Rate</p>
              <p className="font-display text-lg font-extrabold text-[#141414] dark:text-white">
                ₹{worker.dailyRate || '—'}/day
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Rating</p>
              <p className="flex items-center gap-1 font-display text-lg font-extrabold text-[#141414] dark:text-white">
                <Star className="h-4 w-4 fill-[#FFCA20] text-[#FFCA20]" />
                {worker.averageRating?.toFixed(1) || 'New'}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Jobs Completed</p>
              <p className="font-display text-lg font-extrabold text-[#141414] dark:text-white">
                {worker.completedJobsCount || 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Trust Score</p>
              <p className="font-display text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                {worker.trustScore || 0}/100
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Achievement Badges */}
      {worker.badges?.length > 0 && (
        <div className="cc-card mt-5 p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#141414] dark:text-white">
            <Award className="h-5 w-5 text-[#CA8A04]" />
            Verified Badges & Recognition
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {worker.badges.map((badge) => (
              <span
                key={badge}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FFCA20]/20 px-3 py-1 text-xs font-bold text-[#141414] dark:text-[#FFCA20]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#CA8A04]" />
                {badge}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* About / Bio */}
      {worker.bio && (
        <div className="cc-card mt-5 p-5">
          <h2 className="font-display text-base font-bold text-[#141414] dark:text-white">About</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
            {worker.bio}
          </p>
        </div>
      )}

      {/* LinkedIn-Style Work Experience Timeline */}
      <div className="cc-card mt-5 p-5">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#141414] dark:text-white">
          <Building2 className="h-5 w-5 text-[#CA8A04]" />
          Work Experience
        </h2>
        {!worker.workExperience || worker.workExperience.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">
            No project history listed yet ({worker.experienceYears || 0}+ years trade experience).
          </p>
        ) : (
          <div className="mt-4 space-y-5 border-l-2 border-[#FFCA20] pl-5">
            {worker.workExperience.map((exp, idx) => (
              <div key={`${exp.roleTitle}-${idx}`} className="relative">
                <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-[#FFCA20] ring-4 ring-white dark:ring-[#141414]" />
                <h3 className="font-display text-base font-bold text-[#141414] dark:text-white">
                  {exp.roleTitle}
                </h3>
                <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                  {exp.companyOrSite}
                  {exp.location ? ` • ${exp.location}` : ''}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {exp.startDate || 'Earlier'} — {exp.isCurrent ? 'Present' : exp.endDate || 'Completed'}
                </p>
                {exp.description && (
                  <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                    {exp.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Skills & Certifications */}
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="cc-card p-5">
          <h2 className="font-display text-base font-bold text-[#141414] dark:text-white">
            Trade Skills
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(worker.skills || []).map((skill) => (
              <span
                key={skill}
                className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold uppercase text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="cc-card p-5">
          <h2 className="font-display text-base font-bold text-[#141414] dark:text-white">
            Certifications & Licenses
          </h2>
          {worker.certifications?.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm text-neutral-700 dark:text-neutral-300">
              {worker.certifications.map((cert, i) => (
                <li key={`${cert}-${i}`} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  {cert}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-neutral-500">No certifications uploaded yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};
