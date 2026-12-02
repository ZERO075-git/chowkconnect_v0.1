export const PrivacyPolicyPage = () => (
  <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
    <div className="card space-y-4 p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Privacy Policy</h1>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        ChowkConnect collects only the minimum information required to match verified daily-wage
        workers with nearby hirers: mobile number, skills, approximate work area, and identity
        documents for verification.
      </p>
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-300">
        <li>Worker home coordinates are fuzzed in public discovery responses.</li>
        <li>Identity documents are stored privately, masked, and accessible only to authorized admins with audit logging.</li>
        <li>OTP codes and refresh tokens are strictly stored as cryptographic hashes.</li>
        <li>Sensitive user and payment API responses are never cached in offline browser caches.</li>
      </ul>
    </div>
  </div>
);
