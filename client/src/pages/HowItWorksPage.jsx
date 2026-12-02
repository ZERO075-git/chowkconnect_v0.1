import { CheckCircle2, KeyRound, MapPin, ShieldCheck, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';

const STEPS = [
  {
    icon: ShieldCheck,
    title: '1. Quick Gmail or Mobile OTP Sign-In',
    desc: 'Workers and hirers register in seconds via Gmail ID or 6-digit phone OTP. Workers upload an ID document for admin verification.',
  },
  {
    icon: MapPin,
    title: '2. Geo-Matched Jobs (5–20 km)',
    desc: 'Hirers post jobs with skill, wage, and site pin. Nearby verified workers receive instant Socket.io alerts.',
  },
  {
    icon: CheckCircle2,
    title: '3. Instant Accept or Hirer Selection',
    desc: 'Workers either claim First-Accept-Wins jobs in one tap or apply for hirers to select.',
  },
  {
    icon: KeyRound,
    title: '4. Start & End Attendance OTP',
    desc: 'Workers verify Start OTP on site arrival and End OTP when the shift completes.',
  },
  {
    icon: Wallet,
    title: '5. UPI Settlement & Trust Rating',
    desc: 'Razorpay UPI payment link settles wages into the worker ledger, followed by two-way ratings.',
  },
];

export const HowItWorksPage = () => {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="animate-fade-up">
        <h1 className="font-serif text-3xl font-semibold text-slate-900 dark:text-white">
          How ChowkConnect Works
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Five clear steps from job posting to verified attendance and UPI wage settlement.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {STEPS.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div
              key={s.title}
              className="card-hover animate-fade-up flex items-start gap-4"
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{s.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {s.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 text-center">
        <Link to="/login" className="btn-primary min-h-[50px] px-8">
          Get Started Now
        </Link>
      </div>
    </div>
  );
};
