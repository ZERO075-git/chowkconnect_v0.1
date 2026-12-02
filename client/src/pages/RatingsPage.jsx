import { useCallback, useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { bookingsApi, extractApiErrorMessage, ratingsApi } from '../services/api';

const QUICK_TAGS = ['Punctual', 'Clean Work', 'Fair Pay', 'Polite', 'Skilled'];

export const RatingsPage = () => {
  const toast = useToast();
  const [paidBookings, setPaidBookings] = useState([]);
  const [myRatings, setMyRatings] = useState({ given: [], received: [] });
  const [selectedBooking, setSelectedBooking] = useState('');
  const [score, setScore] = useState(5);
  const [tags, setTags] = useState([]);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bkRes, rRes] = await Promise.all([
        bookingsApi.list({ status: 'PAID' }),
        ratingsApi.getMine(),
      ]);
      const paid = bkRes.data.bookings || [];
      const given = rRes.data.given || [];
      const ratedBookingIds = new Set(given.map((g) => g.booking?.toString()));
      const unrated = paid.filter((b) => !ratedBookingIds.has(b._id));

      setPaidBookings(unrated);
      setMyRatings({ given, received: rRes.data.received || [] });
      if (unrated.length > 0) setSelectedBooking(unrated[0]._id);
      else setSelectedBooking('');
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleTag = (tag) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setSubmitting(true);
    try {
      await ratingsApi.create({ bookingId: selectedBooking, score, tags, comment });
      toast.success('Thank you! Rating submitted and trust score updated.');
      setComment('');
      setTags([]);
      loadData();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
        Ratings &amp; Trust Reviews
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Rate completed paid bookings to build transparent community trust scores.
      </p>

      {!loading && paidBookings.length > 0 && (
        <form onSubmit={handleSubmit} className="mt-6 card space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Leave a Rating for Completed Work
          </h2>
          <select
            value={selectedBooking}
            onChange={(e) => setSelectedBooking(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            {paidBookings.map((b) => (
              <option key={b._id} value={b._id}>
                {b.job?.title || 'Booking'} — {new Date(b.workDate).toLocaleDateString()}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setScore(num)}
                className="rounded-xl p-2 hover:bg-amber-50 dark:hover:bg-slate-800"
                aria-label={`Rate ${num} stars`}
              >
                <Star
                  className={`h-8 w-8 ${
                    num <= score ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-sm font-bold">{score} / 5</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  tags.includes(tag)
                    ? 'border-brand-600 bg-brand-700 text-white'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share brief feedback (optional)"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />

          <button type="submit" disabled={submitting} className="btn-primary min-h-[48px]">
            {submitting ? 'Submitting...' : 'Submit Rating'}
          </button>
        </form>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card space-y-3">
          <h2 className="font-bold text-slate-900 dark:text-white">
            Ratings Received ({myRatings.received.length})
          </h2>
          {myRatings.received.length === 0 ? (
            <p className="text-sm text-slate-500">No ratings received yet.</p>
          ) : (
            myRatings.received.map((r) => (
              <div key={r._id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{r.rater?.name || 'User'}</span>
                  <span className="text-xs font-bold text-amber-600">{r.score} ★</span>
                </div>
                {r.comment && <p className="mt-1 text-xs text-slate-500">{r.comment}</p>}
              </div>
            ))
          )}
        </div>

        <div className="card space-y-3">
          <h2 className="font-bold text-slate-900 dark:text-white">
            Ratings Given ({myRatings.given.length})
          </h2>
          {myRatings.given.length === 0 ? (
            <p className="text-sm text-slate-500">No ratings submitted yet.</p>
          ) : (
            myRatings.given.map((r) => (
              <div key={r._id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{r.ratee?.name || 'User'}</span>
                  <span className="text-xs font-bold text-amber-600">{r.score} ★</span>
                </div>
                {r.comment && <p className="mt-1 text-xs text-slate-500">{r.comment}</p>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
