import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Crosshair,
  Heart,
  List,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NearbyRadarMap } from '../../components/NearbyRadarMap';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, hirerApi, workerApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const DiscoverWorkersPage = () => {
  const toast = useToast();
  const [lat, setLat] = useState(28.6139);
  const [lng, setLng] = useState(77.209);
  const [radiusKm, setRadiusKm] = useState(10);
  const [skill, setSkill] = useState('');
  const [workers, setWorkers] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [viewMode, setViewMode] = useState('list');
  const [loading, setLoading] = useState(false);

  const search = useCallback(async () => {
    setLoading(true);
    try {
      const [res, favRes] = await Promise.all([
        workerApi.discover({
          lat,
          lng,
          radiusKm,
          ...(skill ? { skill } : {}),
        }),
        hirerApi.getFavorites().catch(() => ({ data: { favorites: [] } })),
      ]);
      setWorkers(res.data.workers || []);
      setFavorites(favRes.data.favorites || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to search nearby workers'));
    } finally {
      setLoading(false);
    }
  }, [lat, lng, radiusKm, skill, toast]);

  useEffect(() => {
    search();
  }, [search]);

  const detectLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(Number(pos.coords.latitude.toFixed(6)));
      setLng(Number(pos.coords.longitude.toFixed(6)));
    });
  };

  const favoriteIds = new Set(favorites.map((f) => String(f.workerUserId)));

  const handleToggleFavorite = async (workerUserId) => {
    if (!workerUserId) return;
    try {
      if (favoriteIds.has(String(workerUserId))) {
        await hirerApi.removeFavorite(workerUserId);
        toast.info('Removed from saved favorites.');
      } else {
        await hirerApi.addFavorite(workerUserId);
        toast.success('Saved to your favorite workers!');
      }
      const favRes = await hirerApi.getFavorites();
      setFavorites(favRes.data.favorites || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not update favorites'));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Discover Verified Workers Nearby
          </h1>
          <p className="text-sm text-slate-500">
            Showing available ID-verified workers within {radiusKm} km (home coordinates protected)
          </p>
        </div>

        <button type="button" onClick={detectLocation} className="btn-secondary text-sm">
          <Crosshair className="h-4 w-4" />
          Use My GPS
        </button>
      </div>

      <div className="mt-5 card flex flex-wrap items-center gap-3">
        {[5, 10, 20].map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRadiusKm(r)}
            className={`rounded-xl px-3.5 py-2 text-sm font-bold ${
              radiusKm === r
                ? 'bg-brand-700 text-white'
                : 'border border-slate-200 dark:border-slate-800'
            }`}
          >
            {r} km
          </button>
        ))}

        <select
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Skills</option>
          {['mason', 'painter', 'electrician', 'plumber', 'carpenter', 'helper', 'cleaner', 'welder', 'tiler', 'driver'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <div className="ml-auto inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
              viewMode === 'list' ? 'bg-[#FFCA20] text-[#141414]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <List className="h-3.5 w-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
              viewMode === 'map' ? 'bg-[#FFCA20] text-[#141414]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" /> Map
          </button>
        </div>
      </div>

      {favorites.length > 0 && (
        <div className="mt-5 rounded-2xl border border-[#FFCA20]/60 bg-[#FFFBEB] p-4 dark:bg-[#FFCA20]/10">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#141414] dark:text-[#FFCA20]">
            <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
            Your Saved Favorite Workers ({favorites.length})
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
              >
                <span className="font-bold text-[#141414] dark:text-white">
                  {fav.workerProfile?.displayName || 'Worker'}
                </span>
                <Link
                  to={`/hirer/post-job?invite=${fav.workerUserId}&name=${encodeURIComponent(
                    fav.workerProfile?.displayName || 'Worker'
                  )}`}
                  className="font-bold text-[#CA8A04] hover:underline"
                >
                  Re-Hire
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'map' && !loading && (
        <div className="mt-5">
          <NearbyRadarMap
            centerLat={lat}
            centerLng={lng}
            radiusKm={radiusKm}
            markers={workers.map((w) => ({
              id: w.id,
              lat: w.approximateLocation?.coordinates?.[1] ?? lat,
              lng: w.approximateLocation?.coordinates?.[0] ?? lng,
              title: w.displayName,
              subtitle: `${w.skills?.join(', ')} • ${w.distanceKm} km away`,
              meta: `₹${w.dailyRate}/day • Trust ${w.trustScore}/100`,
            }))}
            height="360px"
          />
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {loading ? (
          <div className="card h-36 animate-pulse bg-slate-100 dark:bg-slate-900 sm:col-span-2" />
        ) : workers.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500 sm:col-span-2">
            No verified available workers found within {radiusKm} km for this filter.
          </div>
        ) : (
          workers.map((w) => {
            const isFav = favoriteIds.has(String(w.userId));
            return (
              <div key={w.id} className="card space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {w.profileImage ? (
                      <img
                        src={w.profileImage}
                        alt={w.displayName}
                        className="h-12 w-12 rounded-2xl object-cover ring-2 ring-[#FFCA20]/50"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFCA20] font-display text-base font-extrabold text-[#141414]">
                        {w.displayName?.charAt(0)?.toUpperCase() || 'W'}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/workers/${w.id}`}
                          className="text-lg font-bold text-slate-900 hover:text-[#CA8A04] dark:text-white"
                        >
                          {w.displayName}
                        </Link>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          <ShieldCheck className="h-3.5 w-3.5" /> Verified
                        </span>
                      </div>
                      {w.headline && (
                        <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                          {w.headline}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-500">
                        <MapPin className="inline h-3.5 w-3.5" /> {w.distanceKm} km away •{' '}
                        {w.locality?.area || w.locality?.city || 'Nearby'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold text-brand-700 dark:text-brand-400">
                      {formatInr(w.dailyRate)}
                      <span className="text-xs font-normal text-slate-500">/day</span>
                    </p>
                    {w.userId && (
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(w.userId)}
                        className={`mt-1 inline-flex items-center gap-1 text-xs font-bold ${
                          isFav ? 'text-rose-600' : 'text-slate-400 hover:text-rose-500'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                        {isFav ? 'Saved' : 'Save'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(w.skills || []).map((sk) => (
                    <span
                      key={sk}
                      className="rounded-lg bg-brand-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                    >
                      {sk}
                    </span>
                  ))}
                  {(w.badges || []).slice(0, 2).map((badge) => (
                    <span
                      key={badge}
                      className="rounded-lg bg-[#FFCA20]/20 px-2 py-0.5 text-[11px] font-bold text-[#141414] dark:text-[#FFCA20]"
                    >
                      {badge}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800">
                  <span>
                    <Award className="inline h-4 w-4 text-brand-600" /> Trust: {w.trustScore}/100 • {w.experienceYears} yrs exp
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      to={`/workers/${w.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-bold text-slate-700 hover:border-[#FFCA20] dark:border-slate-700 dark:text-slate-200"
                    >
                      <UserCheck className="h-3.5 w-3.5" /> Profile
                    </Link>
                    {w.userId && (
                      <>
                        <Link
                          to={`/chat?userId=${w.userId}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-bold text-slate-700 hover:border-[#FFCA20] dark:border-slate-700 dark:text-slate-200"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-[#CA8A04]" /> Chat
                        </Link>
                        <Link
                          to={`/hirer/post-job?invite=${w.userId}&name=${encodeURIComponent(w.displayName)}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#FFCA20] px-2.5 py-1.5 font-bold text-[#141414]"
                        >
                          <Briefcase className="h-3.5 w-3.5" /> Invite
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
