import { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, ShieldAlert } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { bookingsApi, disputesApi, extractApiErrorMessage, sosApi } from '../services/api';

export const DisputesPage = () => {
  const toast = useToast();
  const [disputes, setDisputes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [bookingId, setBookingId] = useState('');
  const [type, setType] = useState('WAGE_ISSUE');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sosLoading, setSosLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [dRes, bRes] = await Promise.all([disputesApi.getMine(), bookingsApi.list()]);
      setDisputes(dRes.data.disputes || []);
      setBookings(bRes.data.bookings || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSos = async () => {
    setSosLoading(true);
    const sendSos = async (coords = null) => {
      try {
        await sosApi.trigger({
          ...(bookingId ? { bookingId } : {}),
          description: 'Emergency SOS triggered from ChowkConnect safety panel',
          ...(coords ? { location: { type: 'Point', coordinates: coords } } : {}),
        });
        toast.success('SOS Emergency alert sent to ChowkConnect Admin Team!');
        load();
      } catch (err) {
        toast.error(extractApiErrorMessage(err));
      } finally {
        setSosLoading(false);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => sendSos([pos.coords.longitude, pos.coords.latitude]),
        () => sendSos(null),
        { timeout: 3000 }
      );
    } else {
      sendSos(null);
    }
  };

  const handleSubmitDispute = async (e) => {
    e.preventDefault();
    if (title.trim().length < 3 || description.trim().length < 5) {
      toast.error('Please enter a short title and description');
      return;
    }
    setSubmitting(true);
    try {
      await disputesApi.create({
        ...(bookingId ? { bookingId } : {}),
        type,
        priority: 'HIGH',
        title: title.trim(),
        description: description.trim(),
      });
      toast.success('Dispute raised and assigned for admin review');
      setTitle('');
      setDescription('');
      load();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 dark:border-rose-900 dark:bg-rose-950/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertOctagon className="h-8 w-8 text-rose-600" />
            <div>
              <h1 className="text-xl font-extrabold text-rose-900 dark:text-rose-100">
                Safety SOS &amp; Dispute Support
              </h1>
              <p className="text-sm text-rose-700 dark:text-rose-300">
                Use SOS in an on-site emergency to alert ChowkConnect safety administrators immediately.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={sosLoading}
            onClick={handleSos}
            className="inline-flex min-h-[54px] items-center gap-2 rounded-2xl bg-rose-600 px-6 py-3 text-base font-extrabold text-white shadow-md hover:bg-rose-700"
          >
            <AlertOctagon className="h-5 w-5" />
            <span>{sosLoading ? 'Sending SOS...' : 'TRIGGER SOS ALERT'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmitDispute} className="mt-6 card space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-brand-700" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Raise a Dispute</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500">Issue Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="WAGE_ISSUE">Wage / Payment Issue</option>
              <option value="NO_SHOW">No Show</option>
              <option value="WORK_QUALITY">Work Quality</option>
              <option value="MISCONDUCT">Misconduct</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500">
              Related Booking (Optional)
            </label>
            <select
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">General Issue</option>
              {bookings.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.job?.title || 'Booking'} ({b.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Short summary of the issue"
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        />

        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what happened..."
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        />

        <button type="submit" disabled={submitting} className="btn-primary min-h-[48px]">
          {submitting ? 'Submitting...' : 'Submit Dispute'}
        </button>
      </form>

      <div className="mt-6 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">My Reports &amp; SOS History</h2>
        {disputes.length === 0 ? (
          <div className="card py-8 text-center text-sm text-slate-500">No disputes or SOS reports.</div>
        ) : (
          disputes.map((d) => (
            <div key={d._id} className="card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {d.isSos && (
                    <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                      SOS
                    </span>
                  )}
                  <h3 className="font-bold text-slate-900 dark:text-white">{d.title}</h3>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {d.status}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">{d.description}</p>
              {d.resolutionNote && (
                <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                  Admin Resolution: {d.resolutionNote}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
