import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Hammer,
  HardHat,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Paintbrush,
  Search,
  ShieldCheck,
  Store,
  UserCheck,
  Wallet,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getDashboardPathForRole } from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { fetchHealthStatus } from '../services/api';

const SERVICES = [
  {
    icon: HardHat,
    title: 'Masons & Tilers',
    desc: 'Brickwork, plastering, marble & tile fitting by verified mistri.',
  },
  {
    icon: Zap,
    title: 'Electricians & Plumbers',
    desc: 'Wiring, switchboards, pipe repairs, and bathroom fittings.',
  },
  {
    icon: Paintbrush,
    title: 'Painters & Carpenters',
    desc: 'Interior/exterior wall painting, polishing, and woodwork.',
  },
  {
    icon: Wrench,
    title: 'Helpers & Cleaners',
    desc: 'Reliable site helpers, material shifting, and deep cleaning.',
  },
];

const IMPACT_STATS = [
  { value: '10+', label: 'Verified Trades' },
  { value: '5–20 km', label: 'Live Geo-Matching' },
  { value: '100%', label: 'OTP Attendance Proof' },
  { value: 'Instant', label: 'UPI Wage Ledger' },
];

export const LandingPage = () => {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [quickMode, setQuickMode] = useState('hire'); // 'hire' | 'work'
  const [skill, setSkill] = useState('mason');
  const [area, setArea] = useState('');
  const [radiusKm, setRadiusKm] = useState('10');
  const [health, setHealth] = useState({ state: 'loading', payload: null });

  useEffect(() => {
    let active = true;
    fetchHealthStatus()
      .then((res) => {
        if (active) setHealth({ state: 'online', payload: res.data });
      })
      .catch(() => {
        if (active) setHealth({ state: 'offline', payload: null });
      });
    return () => {
      active = false;
    };
  }, []);

  const handleQuickAction = (e) => {
    e.preventDefault();
    if (isAuthenticated && user) {
      if (quickMode === 'hire' && user.role === 'hirer') {
        navigate('/hirer/discover-workers');
      } else if (quickMode === 'work' && user.role === 'worker') {
        navigate('/worker/jobs');
      } else {
        navigate(getDashboardPathForRole(user.role));
      }
      return;
    }
    navigate(`/login?role=${quickMode === 'hire' ? 'hirer' : 'worker'}`);
  };

  return (
    <div>
      {/* 1. Hero Section — Rapido-style bold yellow accent + split quick-action card */}
      <section className="relative overflow-hidden border-b border-neutral-100 bg-white py-10 dark:border-neutral-800/80 dark:bg-[#0D0E12] sm:py-16">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="animate-slide-left lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FFCA20]/25 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#854D0E] dark:bg-[#FFCA20]/15 dark:text-[#FFCA20]">
              <MapPin className="h-3.5 w-3.5" />
              Made for Bharat • 5–20 km Local Connect
            </span>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] text-[#141414] dark:text-white sm:text-5xl">
              Verified Workers <br className="hidden sm:inline" />
              <span className="rapido-underline">Near You. Fast.</span>
            </h1>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-neutral-600 dark:text-neutral-300 sm:text-lg">
              {t('hero.subtitle')}
            </p>

            {/* Rapido-inspired Quick Action Finder Widget */}
            <form
              onSubmit={handleQuickAction}
              className="mt-7 rounded-3xl border border-neutral-200 bg-white p-4 shadow-lg dark:border-neutral-800 dark:bg-[#16181F] sm:p-5"
            >
              <div className="grid grid-cols-2 gap-2 rounded-full bg-neutral-100 p-1 dark:bg-neutral-900">
                <button
                  type="button"
                  onClick={() => setQuickMode('hire')}
                  className={`min-h-[40px] rounded-full text-xs font-bold transition sm:text-sm ${
                    quickMode === 'hire'
                      ? 'bg-[#141414] text-white shadow-sm dark:bg-[#FFCA20] dark:text-[#141414]'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  I Want to Hire
                </button>
                <button
                  type="button"
                  onClick={() => setQuickMode('work')}
                  className={`min-h-[40px] rounded-full text-xs font-bold transition sm:text-sm ${
                    quickMode === 'work'
                      ? 'bg-[#141414] text-white shadow-sm dark:bg-[#FFCA20] dark:text-[#141414]'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  I Need Work
                </button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="flex items-center rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 dark:border-neutral-700 dark:bg-neutral-900">
                  <Hammer className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FFCA20]" />
                  <select
                    value={skill}
                    onChange={(e) => setSkill(e.target.value)}
                    aria-label="Select Trade"
                    className="w-full bg-transparent px-2.5 py-3 text-sm font-semibold capitalize text-neutral-900 focus:outline-none dark:text-white"
                  >
                    {['mason', 'painter', 'electrician', 'plumber', 'carpenter', 'helper', 'cleaner', 'tiler'].map(
                      (s) => (
                        <option key={s} value={s} className="dark:bg-neutral-900">
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="flex items-center rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 dark:border-neutral-700 dark:bg-neutral-900">
                  <MapPin className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FFCA20]" />
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Area or Pincode"
                    className="min-w-0 flex-1 bg-transparent px-2.5 py-3 text-sm font-medium text-neutral-900 placeholder-neutral-400 focus:outline-none dark:text-white"
                  />
                  <select
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(e.target.value)}
                    aria-label="Search Radius"
                    className="shrink-0 whitespace-nowrap bg-transparent pl-1 text-xs font-bold text-neutral-700 focus:outline-none dark:text-neutral-300"
                  >
                    <option value="5" className="dark:bg-neutral-900">5 km</option>
                    <option value="10" className="dark:bg-neutral-900">10 km</option>
                    <option value="20" className="dark:bg-neutral-900">20 km</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn-primary mt-4 min-h-[52px] w-full text-base">
                <Search className="h-5 w-5" />
                <span>
                  {isAuthenticated
                    ? t('hero.ctaDashboard')
                    : quickMode === 'hire'
                      ? 'Find Verified Workers'
                      : 'Find Daily Work Nearby'}
                </span>
              </button>

              <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-3 text-xs dark:border-neutral-800">
                <span className="font-medium text-neutral-600 dark:text-neutral-400">
                  Buying cement, paint, wires or tools?
                </span>
                <Link
                  to="/shops"
                  className="inline-flex items-center gap-1 font-bold text-[#CA8A04] hover:underline dark:text-[#FFCA20]"
                >
                  <Store className="h-3.5 w-3.5" />
                  Compare Nearby Shop Prices
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </form>
          </div>

          {/* Right Hero Visual with Signature Rapido Yellow Backdrop */}
          <div className="animate-fade-up relative lg:col-span-6">
            <div className="relative mx-auto max-w-lg">
              <div
                aria-hidden="true"
                className="absolute -right-4 -top-4 h-[92%] w-[92%] rounded-[2.5rem] bg-[#FFCA20] dark:bg-[#FFCA20]/90 sm:-right-6 sm:-top-6"
              />
              <div className="group relative overflow-hidden rounded-[2rem] border-4 border-white bg-neutral-100 shadow-2xl dark:border-neutral-900">
                <img
                  src="/images/hero-craftsmen.jpg"
                  alt="Verified Indian masons, painters, and electricians ready for work"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>

              <div className="animate-float-gentle absolute -bottom-4 left-4 right-4 flex items-center justify-between rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-xl dark:border-neutral-700 dark:bg-[#16181F] sm:left-6 sm:right-auto sm:min-w-[290px]">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFCA20] text-[#141414]">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#141414] dark:text-white">
                      100% ID-Verified Workers
                    </p>
                    <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      OTP Attendance + UPI Wage Protection
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Our Services — Rapido-style 4-card clean grid */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="animate-fade-up">
          <h2 className="font-display text-3xl font-extrabold text-[#141414] dark:text-white">
            Our <span className="rapido-underline">Services</span>
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Trusted local trades available daily for households, renovations, and contractors.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((svc, idx) => {
            const Icon = svc.icon;
            return (
              <Link
                key={svc.title}
                to={isAuthenticated ? getDashboardPathForRole(user?.role) : '/login'}
                className="card-hover animate-fade-up group flex flex-col justify-between p-6"
                style={{ animationDelay: `${idx * 70}ms` }}
              >
                <div>
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3C4] text-[#141414] transition-transform duration-300 group-hover:scale-110 dark:bg-[#FFCA20]/20 dark:text-[#FFCA20]">
                    <Icon className="h-7 w-7" />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-[#141414] dark:text-white">
                    {svc.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                    {svc.desc}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#141414] group-hover:text-[#CA8A04] dark:text-[#FFCA20]">
                  <span>Explore</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Rapido-style Split Feature: Quick Workers, Fair Wages */}
      <section className="bg-[#F8F9FA] py-14 dark:bg-[#12141A]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="font-display text-3xl font-extrabold leading-tight text-[#141414] dark:text-white sm:text-4xl">
              Quick Workers, <br />
              <span className="rapido-underline">Fair Daily Wages</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-neutral-600 dark:text-neutral-300">
              Post your requirement in 30 seconds and alert verified workers within 5, 10, or 20 km
              instantly. Pick first-accept-wins for urgent repairs or review applicants for longer
              projects.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/login?role=hirer" className="btn-dark">
                <Briefcase className="h-4 w-4" />
                <span>Post a Job</span>
              </Link>
              <Link to="/how-it-works" className="btn-secondary">
                <span>How It Works</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="group relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-2 shadow-lg dark:border-neutral-800 dark:bg-[#16181F]">
              <img
                src="/images/local-work.jpg"
                alt="Verified Indian electrician calmly working on a clean home fixture"
                className="aspect-[16/10] w-full rounded-2xl object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Rapido-style Split Feature: Safety & Verified Trust */}
      <section className="py-14">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <div className="group overflow-hidden rounded-3xl border border-neutral-200 bg-white p-2 shadow-lg dark:border-neutral-800 dark:bg-[#16181F]">
              <img
                src="/images/verified-trust.jpg"
                alt="Homeowner and artisan confirming verified attendance and UPI wage settlement"
                className="aspect-[16/10] w-full rounded-2xl object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-6">
            <h2 className="font-display text-3xl font-extrabold leading-tight text-[#141414] dark:text-white sm:text-4xl">
              Safety &amp; Trust <br />
              <span className="rapido-underline">At Every Step</span>
            </h2>
            <ul className="mt-5 space-y-3.5 text-sm text-neutral-700 dark:text-neutral-300">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFCA20] text-[#141414]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong>Admin-Verified IDs:</strong> Aadhaar, e-Shram &amp; Voter IDs are privately
                  reviewed before workers get verified alerts.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFCA20] text-[#141414]">
                  <KeyRound className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong>Start &amp; End Attendance OTP:</strong> Verified shift start &amp; finish
                  timestamps protect both parties.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFCA20] text-[#141414]">
                  <Wallet className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong>Razorpay UPI + Emergency SOS:</strong> Instant wage ledger settlement and
                  one-tap SOS safety escalation.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. High-Contrast Charcoal Impact Band */}
      <section className="bg-[#141414] py-12 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-2 gap-6 text-center md:grid-cols-4">
            {IMPACT_STATS.map((stat) => (
              <div key={stat.label} className="space-y-1">
                <p className="font-display text-3xl font-extrabold text-[#FFCA20] sm:text-4xl">
                  {stat.value}
                </p>
                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Dual Conversion Cards (Worker vs Hirer) */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl bg-[#FFCA20] p-7 text-[#141414] shadow-md transition-transform duration-300 hover:-translate-y-1 sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141414]/10 px-3 py-1 text-xs font-extrabold uppercase">
              <UserCheck className="h-3.5 w-3.5" /> For Workers
            </span>
            <h3 className="mt-4 font-display text-2xl font-extrabold sm:text-3xl">
              Find Daily Work Near You
            </h3>
            <p className="mt-2 text-sm font-medium text-[#141414]/85">
              Zero middlemen. Receive nearby job alerts, verify attendance with OTP, and get paid
              directly via UPI.
            </p>
            <Link to="/login?role=worker" className="btn-dark mt-6 inline-flex">
              <span>Join as Worker</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-3xl border border-neutral-200 bg-[#F8F9FA] p-7 shadow-md transition-transform duration-300 hover:-translate-y-1 dark:border-neutral-800 dark:bg-[#16181F] sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141414] px-3 py-1 text-xs font-extrabold uppercase text-white dark:bg-[#FFCA20] dark:text-[#141414]">
              <Briefcase className="h-3.5 w-3.5" /> For Hirers
            </span>
            <h3 className="mt-4 font-display text-2xl font-extrabold text-[#141414] dark:text-white sm:text-3xl">
              Hire Verified Local Talent
            </h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
              Post a job in seconds for your home or construction site and hire trusted craftsmen
              with transparent ratings.
            </p>
            <Link to="/login?role=hirer" className="btn-primary mt-6 inline-flex">
              <span>Hire Workers Now</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Live API Status Pill */}
        <div className="mt-8 card flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Activity className="h-5 w-5 text-[#CA8A04] dark:text-[#FFCA20]" />
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">
                {t('status.systemTitle')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                ChowkConnect Live API • /api/v1/health
              </p>
            </div>
          </div>

          {health.state === 'loading' && (
            <span className="inline-flex items-center gap-2 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {t('status.checking')}
            </span>
          )}

          {health.state === 'online' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {t('status.apiOnline')} ({health.payload?.environment})
              </span>
            </span>
          )}

          {health.state === 'offline' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              <XCircle className="h-4 w-4" />
              <span>{t('status.apiOffline')}</span>
            </span>
          )}
        </div>
      </section>
    </div>
  );
};
