import { ShieldCheck, Users, Wallet } from 'lucide-react';

export const AboutPage = () => {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="card animate-fade-up space-y-6 p-6 sm:p-8">
        <div className="overflow-hidden rounded-2xl border border-stone-200 dark:border-slate-800">
          <img
            src="/images/verified-trust.jpg"
            alt="Homeowner and artisan shaking hands on ChowkConnect"
            className="aspect-[16/7] w-full object-cover"
          />
        </div>

        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900 dark:text-white">
            About ChowkConnect
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            ChowkConnect modernizes India’s daily-wage labour chowk into a trusted, mobile-first
            marketplace. Verified workers discover nearby work without middlemen, and households or
            contractors hire reliable talent with OTP-verified attendance and UPI wage protection.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card-hover p-4">
            <ShieldCheck className="h-6 w-6 text-brand-800 dark:text-brand-400" />
            <h2 className="mt-2 font-bold">Verified Trust</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Admin-checked IDs and transparent two-way trust scores.
            </p>
          </div>
          <div className="card-hover p-4">
            <Users className="h-6 w-6 text-brand-800 dark:text-brand-400" />
            <h2 className="mt-2 font-bold">Simple &amp; Accessible</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Clear icons, large touch buttons, and helpful voice prompts.
            </p>
          </div>
          <div className="card-hover p-4">
            <Wallet className="h-6 w-6 text-brand-800 dark:text-brand-400" />
            <h2 className="mt-2 font-bold">Fair UPI Wages</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Instant UPI settlement and immutable digital wage ledger.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
