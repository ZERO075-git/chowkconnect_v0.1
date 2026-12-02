import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Award, Building2, Camera, Crosshair, ExternalLink, Plus, QrCode, Save, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { LocationMapPicker } from '../../components/LocationMapPicker';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, workerApi } from '../../services/api';

const SKILLS = [
  { id: 'mason', label: 'Mason' },
  { id: 'painter', label: 'Painter' },
  { id: 'electrician', label: 'Electrician' },
  { id: 'plumber', label: 'Plumber' },
  { id: 'carpenter', label: 'Carpenter' },
  { id: 'helper', label: 'Helper' },
  { id: 'cleaner', label: 'Cleaner' },
  { id: 'welder', label: 'Welder' },
  { id: 'tiler', label: 'Tiler' },
  { id: 'driver', label: 'Driver' },
];

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Name is required').max(80),
  headline: z.string().trim().max(140).optional(),
  bio: z.string().trim().max(400).optional(),
  certificationsText: z.string().trim().max(500).optional(),
  skills: z.array(z.string()).min(1, 'Pick at least one skill'),
  experienceYears: z.coerce.number().int().min(0).max(60),
  dailyRate: z.coerce.number().min(100, 'Minimum ₹100').max(50000),
  workingRadiusKm: z.coerce.number().refine((v) => [5, 10, 20].includes(v)),
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
  area: z.string().trim().max(100).optional(),
  city: z.string().trim().max(80).optional(),
  pincode: z
    .string()
    .trim()
    .regex(/^(\d{6})?$/, 'Pincode must be 6 digits')
    .optional(),
});

export const WorkerProfilePage = () => {
  const { profile, setProfile, refreshMe } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [workExperience, setWorkExperience] = useState([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: '',
      headline: '',
      bio: '',
      certificationsText: '',
      skills: ['mason'],
      experienceYears: 2,
      dailyRate: 700,
      workingRadiusKm: 10,
      lng: 77.209,
      lat: 28.6139,
      area: '',
      city: '',
      pincode: '',
    },
  });

  const selectedSkills = watch('skills') || [];
  const watchedLat = watch('lat');
  const watchedLng = watch('lng');
  const watchedRadius = watch('workingRadiusKm');

  useEffect(() => {
    workerApi
      .getMe()
      .then((res) => {
        const p = res.data.profile;
        if (p) {
          setProfile(p);
          setWorkExperience(p.workExperience || []);
          reset({
            displayName: p.displayName || '',
            headline: p.headline || '',
            bio: p.bio || '',
            certificationsText: (p.certifications || []).join(', '),
            skills: p.skills || ['mason'],
            experienceYears: p.experienceYears ?? 0,
            dailyRate: p.dailyRate ?? 700,
            workingRadiusKm: p.workingRadiusKm ?? 10,
            lng: p.location?.coordinates?.[0] ?? 77.209,
            lat: p.location?.coordinates?.[1] ?? 28.6139,
            area: p.locality?.area || '',
            city: p.locality?.city || '',
            pincode: p.locality?.pincode || '',
          });
        }
      })
      .catch(() => {});
  }, [reset, setProfile]);

  const toggleSkill = (skillId) => {
    const exists = selectedSkills.includes(skillId);
    const next = exists
      ? selectedSkills.filter((s) => s !== skillId)
      : [...selectedSkills, skillId];
    setValue('skills', next, { shouldValidate: true });
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported on this device');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('lng', Number(pos.coords.longitude.toFixed(6)));
        setValue('lat', Number(pos.coords.latitude.toFixed(6)));
        toast.success('GPS location updated');
      },
      () => toast.error('Could not access GPS location. Enter coordinates manually.')
    );
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const res = await workerApi.uploadAvatar(file);
      if (res.data.profile) setProfile(res.data.profile);
      await refreshMe();
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Avatar upload failed'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const addExperienceRow = () => {
    setWorkExperience((prev) => [
      ...prev,
      {
        roleTitle: '',
        companyOrSite: '',
        location: '',
        startDate: '',
        endDate: '',
        isCurrent: false,
        description: '',
      },
    ]);
  };

  const updateExperienceRow = (idx, field, value) => {
    setWorkExperience((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const removeExperienceRow = (idx) => {
    setWorkExperience((prev) => prev.filter((_, i) => i !== idx));
  };

  const onSubmit = async (values) => {
    setSaving(true);
    try {
      const cleanedExperience = workExperience
        .filter((e) => e.roleTitle?.trim() && e.companyOrSite?.trim())
        .map((e) => ({
          roleTitle: e.roleTitle.trim(),
          companyOrSite: e.companyOrSite.trim(),
          location: e.location?.trim() || '',
          startDate: e.startDate?.trim() || '',
          endDate: e.isCurrent ? '' : e.endDate?.trim() || '',
          isCurrent: Boolean(e.isCurrent),
          description: e.description?.trim() || '',
        }));

      const certifications = (values.certificationsText || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      const payload = {
        displayName: values.displayName,
        headline: values.headline || '',
        bio: values.bio || '',
        workExperience: cleanedExperience,
        certifications,
        skills: values.skills,
        experienceYears: values.experienceYears,
        dailyRate: values.dailyRate,
        workingRadiusKm: values.workingRadiusKm,
        location: {
          type: 'Point',
          coordinates: [values.lng, values.lat],
        },
        locality: {
          area: values.area || '',
          city: values.city || '',
          ...(values.pincode ? { pincode: values.pincode } : {}),
        },
      };
      const res = await workerApi.upsertMe(payload);
      setProfile(res.data.profile);
      await refreshMe();
      toast.success('Worker profile saved');
      navigate('/worker/dashboard');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Worker Profile Setup
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Fill in your skills, daily wage, and service area
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {profile?._id && (
              <>
                <Link
                  to={`/workers/${profile._id}`}
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Public Profile
                </Link>
                <Link
                  to="/worker/id-card"
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Digital ID Card
                </Link>
              </>
            )}
            <label className="btn-secondary cursor-pointer text-sm">
              <Camera className="h-4 w-4" />
              <span>{uploadingAvatar ? 'Uploading...' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </label>
          </div>
        </div>

        {profile?.profileImage?.url && (
          <div className="mt-4 flex items-center gap-3">
            <img
              src={profile.profileImage.url}
              alt={profile.displayName}
              className="h-14 w-14 rounded-full border border-slate-200 object-cover"
            />
            <span className="text-xs text-slate-500">Current profile photo</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold">Full Name</label>
              <input
                type="text"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('displayName')}
              />
              {errors.displayName && (
                <p className="mt-1 text-xs text-rose-600">{errors.displayName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold">Daily Wage Rate (INR ₹)</label>
              <input
                type="number"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('dailyRate')}
              />
              {errors.dailyRate && (
                <p className="mt-1 text-xs text-rose-600">{errors.dailyRate.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold">
              Professional Headline (LinkedIn-style)
            </label>
            <input
              type="text"
              placeholder="e.g. Senior Tile Mason & Waterproofing Specialist • 8+ yrs in Commercial Fit-outs"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              {...register('headline')}
            />
          </div>

          <div>
            <span className="block text-sm font-semibold">Select Your Skills</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {SKILLS.map((s) => {
                const active = selectedSkills.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSkill(s.id)}
                    className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                      active
                        ? 'border-brand-600 bg-brand-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
            {errors.skills && (
              <p className="mt-1 text-xs text-rose-600">{errors.skills.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold">Experience (Years)</label>
              <input
                type="number"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('experienceYears')}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold">Working Radius (km)</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('workingRadiusKm')}
              >
                <option value={5}>5 km</option>
                <option value={10}>10 km</option>
                <option value={20}>20 km</option>
              </select>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">Work Location (GeoJSON)</span>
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
              <div>
                <label className="block text-xs font-medium text-slate-500">Latitude</label>
                <input
                  type="number"
                  step="any"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  {...register('lat')}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500">Longitude</label>
                <input
                  type="number"
                  step="any"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  {...register('lng')}
                />
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                placeholder="Area / Chowk"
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
                placeholder="6-digit Pincode"
                maxLength={6}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('pincode')}
              />
            </div>

            <div className="mt-4">
              <p className="mb-1.5 text-xs font-semibold text-slate-500">
                Tap or drag the yellow pin to set your exact Chowk / service radius
              </p>
              <LocationMapPicker
                lat={watchedLat}
                lng={watchedLng}
                radiusKm={Number(watchedRadius || 10)}
                onChange={({ lat: newLat, lng: newLng }) => {
                  setValue('lat', newLat, { shouldValidate: true });
                  setValue('lng', newLng, { shouldValidate: true });
                }}
                height="220px"
              />
            </div>
          </div>

          {/* LinkedIn-Style Work Experience Timeline Builder */}
          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold">
                <Building2 className="h-4 w-4 text-[#CA8A04]" />
                Work Experience & Project History
              </span>
              <button
                type="button"
                onClick={addExperienceRow}
                className="inline-flex items-center gap-1 rounded-full bg-[#FFCA20] px-3 py-1.5 text-xs font-bold text-[#141414]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Role / Site
              </button>
            </div>

            {workExperience.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Add past contractors, construction sites, or projects so hirers see your real track record.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {workExperience.map((exp, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        Experience #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeExperienceRow(idx)}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        <Trash2 className="inline h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Role Title (e.g. Lead Electrician)"
                        value={exp.roleTitle}
                        onChange={(e) => updateExperienceRow(idx, 'roleTitle', e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        placeholder="Company / Contractor / Site"
                        value={exp.companyOrSite}
                        onChange={(e) => updateExperienceRow(idx, 'companyOrSite', e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        placeholder="Start (e.g. Jan 2022)"
                        value={exp.startDate || ''}
                        onChange={(e) => updateExperienceRow(idx, 'startDate', e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        placeholder="End (or check Present)"
                        disabled={exp.isCurrent}
                        value={exp.isCurrent ? 'Present' : exp.endDate || ''}
                        onChange={(e) => updateExperienceRow(idx, 'endDate', e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(exp.isCurrent)}
                          onChange={(e) => updateExperienceRow(idx, 'isCurrent', e.target.checked)}
                        />
                        Currently working here
                      </label>
                      <input
                        type="text"
                        placeholder="City / Location"
                        value={exp.location || ''}
                        onChange={(e) => updateExperienceRow(idx, 'location', e.target.value)}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Key work done (e.g. 3-phase wiring & panel board fitting for 24 apartments)"
                      value={exp.description || ''}
                      onChange={(e) => updateExperienceRow(idx, 'description', e.target.value)}
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold">
              <Award className="h-4 w-4 text-[#CA8A04]" />
              Certifications & Trade Licenses (comma-separated)
            </label>
            <input
              type="text"
              placeholder="e.g. ITI Wireman License, PMKVY Masonry Certificate, Safety Training"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              {...register('certificationsText')}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold">Short Bio / Experience Summary</label>
            <textarea
              rows={3}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              placeholder="e.g. 5 years experience in plastering, brickwork, and tile fitting."
              {...register('bio')}
            />
          </div>

          <button type="submit" disabled={saving} className="btn-primary min-h-[54px] w-full">
            <Save className="h-5 w-5" />
            <span>{saving ? 'Saving Profile...' : 'Save Worker Profile'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
