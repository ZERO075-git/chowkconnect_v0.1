import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Crosshair, Send, Share2, Sparkles, UserCheck } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LocationMapPicker } from '../../components/LocationMapPicker';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, jobsApi } from '../../services/api';

const postJobSchema = z.object({
  title: z.string().trim().min(3, 'Enter a short job title').max(120),
  description: z.string().trim().max(1000).optional(),
  skill: z.enum([
    'mason',
    'painter',
    'electrician',
    'plumber',
    'carpenter',
    'helper',
    'cleaner',
    'welder',
    'tiler',
    'driver',
  ]),
  workersNeeded: z.coerce.number().int().min(1).max(50),
  wagePerDay: z.coerce.number().min(100, 'Minimum ₹100/day').max(50000),
  workDate: z.string().min(1, 'Select a work date'),
  durationDays: z.coerce.number().int().min(1).max(90),
  startTimeSlot: z.string().default('09:00'),
  searchRadiusKm: z.coerce.number().refine((v) => [5, 10, 20].includes(v)),
  acceptanceMode: z.enum(['FIRST_ACCEPT_WINS', 'HIRER_SELECTION']),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  area: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  landmark: z.string().trim().max(120).optional(),
  pincode: z
    .string()
    .trim()
    .regex(/^(\d{6})?$/, 'Pincode must be 6 digits')
    .optional(),
});

export const PostJobPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const [wageGuide, setWageGuide] = useState({});
  const invitedWorkerId = searchParams.get('invite') || '';
  const invitedWorkerName = searchParams.get('name') || '';

  const todayStr = new Date().toISOString().split('T')[0];

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(postJobSchema),
    defaultValues: {
      title: '',
      description: '',
      skill: 'mason',
      workersNeeded: 1,
      wagePerDay: 800,
      workDate: todayStr,
      durationDays: 1,
      startTimeSlot: '09:00',
      searchRadiusKm: 10,
      acceptanceMode: 'FIRST_ACCEPT_WINS',
      lat: 28.6139,
      lng: 77.209,
      area: '',
      city: '',
      landmark: '',
      pincode: '',
    },
  });

  const acceptanceMode = watch('acceptanceMode');
  const selectedSkill = watch('skill');
  const watchedLat = watch('lat');
  const watchedLng = watch('lng');
  const watchedRadius = watch('searchRadiusKm');

  useEffect(() => {
    jobsApi
      .getWageGuide()
      .then((res) => setWageGuide(res.data.wageGuide || {}))
      .catch(() => {});
  }, []);

  const skillWage = wageGuide[selectedSkill];

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('lat', Number(pos.coords.latitude.toFixed(6)));
        setValue('lng', Number(pos.coords.longitude.toFixed(6)));
        toast.success('Work site GPS coordinates updated');
      },
      () => toast.error('Unable to read GPS location')
    );
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        title: values.title,
        description: values.description || '',
        skill: values.skill,
        workersNeeded: values.workersNeeded,
        wagePerDay: values.wagePerDay,
        workDate: values.workDate,
        durationDays: values.durationDays,
        startTimeSlot: values.startTimeSlot,
        searchRadiusKm: values.searchRadiusKm,
        acceptanceMode: values.acceptanceMode,
        location: {
          type: 'Point',
          coordinates: [values.lng, values.lat],
        },
        address: {
          area: values.area || '',
          city: values.city || '',
          landmark: values.landmark || '',
          ...(values.pincode ? { pincode: values.pincode } : {}),
        },
        ...(invitedWorkerId ? { invitedWorkerId } : {}),
      };

      const res = await jobsApi.create(payload);
      toast.success(
        `Job posted! ${res.data.matchedWorkersNotified || 0} nearby verified worker(s) alerted.`
      );
      navigate('/hirer/jobs');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to post job'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Post a Job</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Verified workers within your selected radius will receive instant live alerts.
        </p>

        {invitedWorkerId && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFCA20] bg-[#FFFBEB] p-3.5 text-sm dark:bg-[#FFCA20]/10">
            <div className="flex items-center gap-2 font-bold text-[#141414] dark:text-[#FFCA20]">
              <UserCheck className="h-4 w-4 text-[#CA8A04]" />
              Direct Hire Invite for {invitedWorkerName || 'Selected Worker'}
            </div>
            <button
              type="button"
              onClick={() => setSearchParams({}, { replace: true })}
              className="text-xs font-semibold text-neutral-600 hover:underline dark:text-neutral-300"
            >
              Remove Direct Invite
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold">Job Title</label>
            <input
              type="text"
              placeholder="e.g. Bathroom Tile Repair / Exterior Wall Painting"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
              {...register('title')}
            />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold">Skill Required</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 capitalize dark:border-slate-700 dark:bg-slate-950"
                {...register('skill')}
              >
                {['mason', 'painter', 'electrician', 'plumber', 'carpenter', 'helper', 'cleaner', 'welder', 'tiler', 'driver'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold">Workers Needed</label>
              <input
                type="number"
                min={1}
                max={50}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('workersNeeded')}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold">Daily Wage (INR ₹)</label>
              <input
                type="number"
                min={100}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('wagePerDay')}
              />
              {errors.wagePerDay && (
                <p className="mt-1 text-xs text-rose-600">{errors.wagePerDay.message}</p>
              )}
            </div>
          </div>

          {skillWage && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs dark:border-amber-800/60 dark:bg-amber-950/30">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                <Sparkles className="h-4 w-4 text-[#CA8A04]" />
                <span>
                  <strong className="capitalize">{selectedSkill} Fair Wage Guide:</strong> Market range{' '}
                  <strong>₹{skillWage.minInr}–₹{skillWage.maxInr}/day</strong> (Recommended:{' '}
                  <strong>₹{skillWage.recommendedInr}</strong>)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setValue('wagePerDay', skillWage.recommendedInr, { shouldValidate: true })}
                className="rounded-full bg-[#FFCA20] px-3 py-1 font-bold text-[#141414] transition hover:bg-[#eab308]"
              >
                Use ₹{skillWage.recommendedInr}
              </button>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold">Work Date</label>
              <input
                type="date"
                min={todayStr}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('workDate')}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold">Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={90}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('durationDays')}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold">Geo-Alert Radius</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('searchRadiusKm')}
              >
                <option value={5}>5 km</option>
                <option value={10}>10 km</option>
                <option value={20}>20 km</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold">Booking Mode</span>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setValue('acceptanceMode', 'FIRST_ACCEPT_WINS')}
                className={`rounded-2xl border p-4 text-left ${
                  acceptanceMode === 'FIRST_ACCEPT_WINS'
                    ? 'border-brand-600 bg-brand-50 dark:border-brand-500 dark:bg-brand-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <strong className="block text-sm">First Accept Wins (Instant)</strong>
                <span className="mt-1 block text-xs text-slate-500">
                  First verified nearby worker to accept gets confirmed immediately.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setValue('acceptanceMode', 'HIRER_SELECTION')}
                className={`rounded-2xl border p-4 text-left ${
                  acceptanceMode === 'HIRER_SELECTION'
                    ? 'border-brand-600 bg-brand-50 dark:border-brand-500 dark:bg-brand-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <strong className="block text-sm">Review &amp; Pick Applicants</strong>
                <span className="mt-1 block text-xs text-slate-500">
                  Workers apply and you choose from profiles &amp; trust scores.
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">Work Site Location Pin</span>
              <button
                type="button"
                onClick={detectLocation}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Use Current GPS
              </button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                type="number"
                step="any"
                placeholder="Latitude"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('lat')}
              />
              <input
                type="number"
                step="any"
                placeholder="Longitude"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('lng')}
              />
              <input
                type="text"
                placeholder="Area / Colony"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('area')}
              />
              <input
                type="text"
                placeholder="City"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('city')}
              />
              <input
                type="text"
                placeholder="Landmark"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('landmark')}
              />
              <input
                type="text"
                maxLength={6}
                placeholder="6-digit Pincode"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('pincode')}
              />
            </div>

            <div className="mt-4">
              <p className="mb-1.5 text-xs font-semibold text-slate-500">
                Pin exact work site on the map (or drag marker)
              </p>
              <LocationMapPicker
                lat={watchedLat}
                lng={watchedLng}
                radiusKm={Number(watchedRadius || 10)}
                onChange={({ lat: nLat, lng: nLng }) => {
                  setValue('lat', nLat, { shouldValidate: true });
                  setValue('lng', nLng, { shouldValidate: true });
                }}
                height="220px"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold">Work Description (Optional)</label>
            <textarea
              rows={3}
              placeholder="Tools provided, material details, reporting instructions..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              {...register('description')}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={submitting} className="btn-primary min-h-[54px] flex-1">
              <Send className="h-5 w-5" />
              <span>{submitting ? 'Posting & Alerting Workers...' : 'Post Job Now'}</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Hiring on ChowkConnect: ${watch('title') || 'Daily-Wage Job'} (${selectedSkill}) at ₹${watch('wagePerDay')}/day in ${watch('area') || 'nearby area'}. Join & apply at ${window.location.origin}/worker/jobs`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary inline-flex min-h-[54px] items-center justify-center gap-2 px-5 text-sm font-bold text-emerald-700 dark:text-emerald-300"
            >
              <Share2 className="h-4 w-4" />
              Share on WhatsApp
            </a>
          </div>
        </form>
      </div>
    </div>
  );
};
