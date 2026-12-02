import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Briefcase, Building2, CalendarCheck, MapPin, MessageCircle, PlusCircle, Receipt, Search, ShieldAlert, ShieldCheck, Star, Store, UserCog } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { hirerApi } from '../../services/api';

export const HirerDashboardPage = () => {
  const { t } = useTranslation();
  const { user, profile, setProfile } = useAuth();
  const [loading, setLoading] = useState(!profile);

  useEffect(() => {
    let active = true;
    hirerApi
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {t('hirer.dashboardTitle')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {user?.name || user?.email || user?.phone} • {user?.email || user?.phone}
          </p>
        </div>
        <Link to="/hirer/profile" className="btn-secondary text-sm">
          <UserCog className="h-4 w-4" />
          <span>{t('hirer.editProfile')}</span>
        </Link>
      </div>

      {!profile ? (
        <div className="mt-6 card border-brand-200 bg-brand-50/70 p-6 dark:border-brand-800 dark:bg-brand-950/30">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Complete your Hirer Profile
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Save your household or contractor address so you can post jobs quickly in Phase 3.
          </p>
          <Link to="/hirer/profile" className="btn-primary mt-4 inline-flex">
            <UserCog className="h-5 w-5" />
            <span>{t('hirer.editProfile')}</span>
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="card">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Account Type</span>
              <Building2 className="h-4 w-4 text-brand-700" />
            </div>
            <p className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
              {profile.hirerType}
            </p>
            {profile.companyName && (
              <p className="mt-1 text-xs text-slate-500">{profile.companyName}</p>
            )}
          </div>

          <div className="card">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Trust Score</span>
              <ShieldCheck className="h-4 w-4 text-brand-700" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              {profile.trustScore ?? 60}
              <span className="text-sm font-medium text-slate-400"> / 100</span>
            </p>
          </div>

          <div className="card">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Default Location</span>
              <MapPin className="h-4 w-4 text-brand-700" />
            </div>
            <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
              {profile.address?.area || 'Not set'}
              {profile.address?.city ? `, ${profile.address.city}` : ''}
            </p>
            {profile.address?.pincode && (
              <p className="mt-1 text-xs text-slate-500">PIN: {profile.address.pincode}</p>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          to="/hirer/post-job"
          className="card flex items-center gap-4 border-brand-200 bg-brand-50/50 transition hover:border-brand-500 dark:border-brand-900 dark:bg-brand-950/20"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-700 text-white">
            <PlusCircle className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Post a Job</h3>
            <p className="text-xs text-slate-500">Alert nearby verified workers</p>
          </div>
        </Link>

        <Link
          to="/hirer/jobs"
          className="card flex items-center gap-4 transition hover:border-brand-400"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Briefcase className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Manage Jobs</h3>
            <p className="text-xs text-slate-500">Review applicants &amp; cancel</p>
          </div>
        </Link>

        <Link
          to="/hirer/discover-workers"
          className="card flex items-center gap-4 transition hover:border-brand-400"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Search className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Discover Workers</h3>
            <p className="text-xs text-slate-500">Find verified talent 5–20 km away</p>
          </div>
        </Link>

        <Link
          to="/hirer/bookings"
          className="card flex items-center gap-4 transition hover:border-brand-400"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <CalendarCheck className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Bookings &amp; OTPs</h3>
            <p className="text-xs text-slate-500">Generate Start/End OTP &amp; pay UPI</p>
          </div>
        </Link>

        <Link
          to="/hirer/payments"
          className="card flex items-center gap-4 transition hover:border-brand-400"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Receipt className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Payment History</h3>
            <p className="text-xs text-slate-500">Track UPI receipts &amp; status</p>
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
            <h3 className="font-bold text-slate-900 dark:text-white">Ratings</h3>
            <p className="text-xs text-slate-500">Rate workers after paid jobs</p>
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
            <p className="text-xs text-slate-500">Message workers directly in real time</p>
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
            <p className="text-xs text-slate-500">Compare prices &amp; stock nearby</p>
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
            <p className="text-xs text-slate-500">Emergency SOS &amp; issue support</p>
          </div>
        </Link>
      </div>
    </div>
  );
};
