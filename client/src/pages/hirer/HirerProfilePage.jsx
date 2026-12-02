import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Crosshair, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, hirerApi } from '../../services/api';

const hirerSchema = z.object({
  displayName: z.string().trim().min(2, 'Name is required').max(80),
  hirerType: z.enum(['HOUSEHOLD', 'CONTRACTOR', 'BUSINESS']),
  companyName: z.string().trim().max(120).optional(),
  gstNumber: z.string().trim().max(20).optional(),
  line1: z.string().trim().max(150).optional(),
  area: z.string().trim().max(100).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  pincode: z
    .string()
    .trim()
    .regex(/^(\d{6})?$/, 'Pincode must be 6 digits')
    .optional(),
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
});

export const HirerProfilePage = () => {
  const { setProfile, refreshMe } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(hirerSchema),
    defaultValues: {
      displayName: '',
      hirerType: 'HOUSEHOLD',
      companyName: '',
      gstNumber: '',
      line1: '',
      area: '',
      city: '',
      state: '',
      pincode: '',
      lng: 77.209,
      lat: 28.6139,
    },
  });

  useEffect(() => {
    hirerApi
      .getMe()
      .then((res) => {
        const p = res.data.profile;
        if (p) {
          setProfile(p);
          reset({
            displayName: p.displayName || '',
            hirerType: p.hirerType || 'HOUSEHOLD',
            companyName: p.companyName || '',
            gstNumber: p.gstNumber || '',
            line1: p.address?.line1 || '',
            area: p.address?.area || '',
            city: p.address?.city || '',
            state: p.address?.state || '',
            pincode: p.address?.pincode || '',
            lng: p.defaultLocation?.coordinates?.[0] ?? 77.209,
            lat: p.defaultLocation?.coordinates?.[1] ?? 28.6139,
          });
        }
      })
      .catch(() => {});
  }, [reset, setProfile]);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('lng', Number(pos.coords.longitude.toFixed(6)));
        setValue('lat', Number(pos.coords.latitude.toFixed(6)));
        toast.success('GPS location updated');
      },
      () => toast.error('Unable to read GPS location')
    );
  };

  const onSubmit = async (values) => {
    setSaving(true);
    try {
      const payload = {
        displayName: values.displayName,
        hirerType: values.hirerType,
        companyName: values.companyName || '',
        gstNumber: values.gstNumber || '',
        defaultLocation: {
          type: 'Point',
          coordinates: [values.lng, values.lat],
        },
        address: {
          line1: values.line1 || '',
          area: values.area || '',
          city: values.city || '',
          state: values.state || '',
          ...(values.pincode ? { pincode: values.pincode } : {}),
        },
      };
      const res = await hirerApi.upsertMe(payload);
      setProfile(res.data.profile);
      await refreshMe();
      toast.success('Hirer profile saved');
      navigate('/hirer/dashboard');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save hirer profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Hirer Profile Setup
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Set up your household, contractor, or business details
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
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
              <label className="block text-sm font-semibold">Hirer Category</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('hirerType')}
              >
                <option value="HOUSEHOLD">Household</option>
                <option value="CONTRACTOR">Contractor</option>
                <option value="BUSINESS">Local Business</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold">Company / Firm Name (Optional)</label>
              <input
                type="text"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
                {...register('companyName')}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold">GST Number (Optional)</label>
              <input
                type="text"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 uppercase dark:border-slate-700 dark:bg-slate-950"
                {...register('gstNumber')}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">Site / Home Location</span>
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
                placeholder="Street / House No."
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
                {...register('line1')}
              />
              <input
                type="text"
                placeholder="Area / Locality"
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
                placeholder="State"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('state')}
              />
              <input
                type="text"
                maxLength={6}
                placeholder="6-digit Pincode"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                {...register('pincode')}
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary min-h-[54px] w-full">
            <Save className="h-5 w-5" />
            <span>{saving ? 'Saving...' : 'Save Hirer Profile'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
