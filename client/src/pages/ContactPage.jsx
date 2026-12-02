import { Mail, MapPin, PhoneCall } from 'lucide-react';

export const ContactPage = () => (
  <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
    <div className="card space-y-5 p-6 sm:p-8">
      <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Contact Support</h1>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Need help with worker verification, wage settlement, or safety disputes? Reach our team:
      </p>
      <div className="space-y-3 text-sm">
        <div className="flex items-center gap-3">
          <PhoneCall className="h-5 w-5 text-brand-700" />
          <span>Helpline: +91 1800-000-CHOWK (Mon–Sat, 8 AM – 8 PM IST)</span>
        </div>
        <div className="flex items-center gap-3">
          <Mail className="h-5 w-5 text-brand-700" />
          <span>support@chowkconnect.in</span>
        </div>
        <div className="flex items-center gap-3">
          <MapPin className="h-5 w-5 text-brand-700" />
          <span>Bengaluru &amp; New Delhi Operations Hub, India</span>
        </div>
      </div>
    </div>
  </div>
);
