import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  MapPin,
  MessageCircle,
  Printer,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { bookingsApi, extractApiErrorMessage } from '../../services/api';
import { formatInr } from '../../utils/format';

export const WorkerBookingsPage = () => {
  const toast = useToast();
  const { lastEvent } = useSocket();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [otpInputs, setOtpInputs] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsApi.list();
      setBookings(res.data.bookings || []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings, lastEvent]);

  const speakOtpHint = (type) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const text =
      type === 'start'
        ? 'Ask the hirer for the 6 digit Start OTP when you arrive and enter it here.'
        : 'Ask the hirer for the 6 digit End OTP after finishing work and enter it here.';
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    window.speechSynthesis.speak(u);
  };

  const handleVerifyOtp = async (bookingId, kind) => {
    const otp = (otpInputs[bookingId] || '').trim();
    if (!/^\d{6}$/.test(otp)) {
      toast.error('Please enter the 6-digit OTP from the hirer');
      return;
    }

    setSubmittingId(bookingId);
    try {
      if (kind === 'start') {
        await bookingsApi.verifyStartOtp(bookingId, otp);
        toast.success('Start OTP verified! Work attendance started.');
      } else {
        await bookingsApi.verifyEndOtp(bookingId, otp);
        toast.success('End OTP verified! UPI payment link sent to hirer.');
      }
      setOtpInputs((prev) => ({ ...prev, [bookingId]: '' }));
      loadBookings();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'OTP verification failed'));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleCheckIn = async (bk, action) => {
    const dayNumber = Math.min(bk.durationDays || 1, (bk.dailyCheckIns?.length || 0) + 1);
    setSubmittingId(bk._id);
    try {
      await bookingsApi.logCheckIn(bk._id, {
        dayNumber,
        action,
        notes: `${action === 'CHECK_IN' ? 'Arrived at site' : 'Finished shift'} (Day ${dayNumber})`,
      });
      toast.success(`Day ${dayNumber} ${action === 'CHECK_IN' ? 'Check-In' : 'Check-Out'} logged!`);
      loadBookings();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to log check-in'));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleOpenReceipt = async (bookingId) => {
    try {
      const res = await bookingsApi.getReceipt(bookingId);
      setReceipt(res.data.receipt);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not load wage receipt'));
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
        Active Bookings &amp; Attendance OTP
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Verify Start OTP upon arrival and End OTP when work finishes to trigger UPI payment.
      </p>

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-36 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : bookings.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No bookings yet. Accept a nearby job to get started!
          </div>
        ) : (
          bookings.map((bk) => {
            const needsStart = bk.status === 'CONFIRMED';
            const needsEnd = bk.status === 'STARTED';

            const handleCheckIn = async (bk, action) => {
    const dayNumber = Math.min(bk.durationDays || 1, (bk.dailyCheckIns?.length || 0) + 1);
    setSubmittingId(bk._id);
    try {
      await bookingsApi.logCheckIn(bk._id, {
        dayNumber,
        action,
        notes: `${action === 'CHECK_IN' ? 'Arrived at site' : 'Finished shift'} (Day ${dayNumber})`,
      });
      toast.success(`Day ${dayNumber} ${action === 'CHECK_IN' ? 'Check-In' : 'Check-Out'} logged!`);
      loadBookings();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to log check-in'));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleOpenReceipt = async (bookingId) => {
    try {
      const res = await bookingsApi.getReceipt(bookingId);
      setReceipt(res.data.receipt);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not load wage receipt'));
    }
  };

  return (
              <div key={bk._id} className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                      {bk.status}
                    </span>
                    <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                      {bk.job?.title || 'Booked Work'}
                    </h2>
                    <p className="text-sm text-slate-500">
                      Hirer: {bk.hirer?.name || bk.hirer?.phone} • Total:{' '}
                      <strong>{formatInr(bk.totalAmount)}</strong> ({bk.durationDays} day(s))
                    </p>
                  </div>

                  <div className="text-right text-xs text-slate-500">
                    <div className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(bk.workDate).toLocaleDateString()}
                    </div>
                    <div className="mt-1 flex items-center justify-end gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {bk.job?.address?.area || 'Site'}
                    </div>
                  </div>
                </div>

                {(needsStart || needsEnd) && (
                  <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-900 dark:bg-brand-950/20">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {needsStart
                          ? 'Enter 6-Digit Start OTP (On Arrival)'
                          : 'Enter 6-Digit End OTP (Work Complete)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakOtpHint(needsStart ? 'start' : 'end')}
                        className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-100 dark:text-brand-300"
                        aria-label="Listen to OTP instructions"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <div className="flex flex-1 items-center rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                        <KeyRound className="h-4 w-4 text-brand-600" />
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="6-digit OTP"
                          value={otpInputs[bk._id] || ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({ ...prev, [bk._id]: e.target.value }))
                          }
                          className="w-full bg-transparent px-3 py-3 font-mono text-lg font-bold tracking-widest focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={submittingId === bk._id}
                        onClick={() => handleVerifyOtp(bk._id, needsStart ? 'start' : 'end')}
                        className="btn-primary min-h-[48px] px-6 text-sm"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {submittingId === bk._id
                            ? 'Verifying...'
                            : needsStart
                              ? 'Verify Start OTP'
                              : 'Verify End OTP'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {bk.status === 'ENDED' && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    End OTP verified. Waiting for hirer UPI payment confirmation.
                  </div>
                )}

                {bk.status === 'STARTED' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-700 dark:text-neutral-300">
                      <Clock className="h-4 w-4 text-[#CA8A04]" />
                      Daily Logs Recorded: {bk.dailyCheckIns?.length || 0} / {bk.durationDays} day(s)
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={submittingId === bk._id}
                        onClick={() => handleCheckIn(bk, 'CHECK_IN')}
                        className="rounded-lg bg-[#FFCA20] px-3 py-1.5 font-bold text-[#141414]"
                      >
                        Log Check-In
                      </button>
                      <button
                        type="button"
                        disabled={submittingId === bk._id}
                        onClick={() => handleCheckIn(bk, 'CHECK_OUT')}
                        className="rounded-lg border border-neutral-300 px-3 py-1.5 font-bold text-neutral-700 dark:border-neutral-700 dark:text-neutral-200"
                      >
                        Log Check-Out
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  {bk.status === 'PAID' ? (
                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <ShieldCheck className="h-4 w-4" />
                      Paid ({formatInr(bk.totalAmount)}) — Credited to Wage Ledger
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {bk.bonusAmountInr > 0 ? `Includes ₹${bk.bonusAmountInr} bonus` : 'Standard daily wage'}
                    </span>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {(bk.hirer?._id || bk.hirer) && (
                      <Link
                        to={`/chat?userId=${bk.hirer?._id || bk.hirer}&bookingId=${bk._id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#FFCA20] dark:border-slate-700 dark:text-slate-200"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-[#CA8A04]" />
                        Message Customer
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenReceipt(bk._id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#FFCA20] dark:border-slate-700 dark:text-slate-200"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Wage Receipt
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#141414]">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <div>
                <p className="text-xs font-bold uppercase text-[#CA8A04]">Wage Receipt</p>
                <h3 className="font-display text-lg font-extrabold text-[#141414] dark:text-white">
                  {receipt.receiptNumber}
                </h3>
              </div>
              <button type="button" onClick={() => setReceipt(null)} className="p-1 text-neutral-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <p><strong>Job:</strong> {receipt.jobTitle} ({receipt.skill})</p>
              <p><strong>Worker:</strong> {receipt.worker?.name}</p>
              <p><strong>Customer:</strong> {receipt.hirer?.name}</p>
              <p><strong>Base Wages:</strong> ₹{receipt.baseWagesInr} ({receipt.durationDays} day(s))</p>
              {receipt.bonusAmountInr > 0 && (
                <p><strong>Bonus / Overtime:</strong> ₹{receipt.bonusAmountInr} ({receipt.bonusReason || 'Extra work'})</p>
              )}
              <p className="border-t border-neutral-200 pt-2 font-display text-lg font-extrabold dark:border-neutral-800">
                Total Amount: ₹{receipt.totalAmountInr}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="cc-btn-primary mt-5 flex w-full items-center justify-center gap-2 py-2.5 text-sm print:hidden"
            >
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
