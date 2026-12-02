export const TermsPage = () => (
  <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
    <div className="card space-y-4 p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
        Terms &amp; Conditions
      </h1>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        By using ChowkConnect, workers and hirers agree to provide truthful identity and job
        details, honor confirmed bookings, verify attendance using Start and End OTPs, and settle
        agreed wages promptly via UPI.
      </p>
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-300">
        <li>Misuse of SOS alerts, harassment, or fraudulent bookings leads to account suspension.</li>
        <li>Disputes are reviewed by administrators using attendance timestamps, payment logs, and audit history.</li>
      </ul>
    </div>
  </div>
);
