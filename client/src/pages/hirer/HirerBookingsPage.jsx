import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  KeyRound,
  MessageCircle,
  PlusCircle,
  Printer,
  Wallet,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { bookingsApi, extractApiErrorMessage, paymentsApi } from '../../services/api';
import { formatInr } from '../../utils/format';

export const HirerBookingsPage = () => {
  const toast = useToast();
  const { lastEvent } = useSocket();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generatedOtps, setGeneratedOtps] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [bonusInputs, setBonusInputs] = useState({});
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

  const handleGenerateOtp = async (bookingId, kind) => {
    setBusyId(bookingId);
    try {
      const res =
        kind === 'start'
          ? await bookingsApi.generateStartOtp(bookingId)
          : await bookingsApi.generateEndOtp(bookingId);
      setGeneratedOtps((prev) => ({
        ...prev,
        [bookingId]: { kind, otp: res.data.otp, expiresAt: res.data.expiresAt },
      }));
      toast.success(
        `${kind === 'start' ? 'Start' : 'End'} OTP generated! Share it with the worker.`
      );
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleMockPay = async (booking) => {
    if (!booking.payment?.paymentLinkId) return;
    setBusyId(booking._id);
    try {
      await paymentsApi.mockComplete(booking.payment.paymentLinkId);
      toast.success('UPI payment confirmed via signed webhook!');
      loadBookings();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleAddBonus = async (bookingId) => {
    const entry = bonusInputs[bookingId] || {};
    const amount = Number(entry.amount || 0);
    if (!amount || amount <= 0) {
      toast.error('Enter a valid bonus/overtime amount in INR');
      return;
    }
    setBusyId(bookingId);
    try {
      await bookingsApi.addBonus(bookingId, {
        bonusAmountInr: amount,
        bonusReason: entry.reason || 'Overtime / good work bonus',
      });
      toast.success(`Added ₹${amount} overtime/bonus!`);
      loadBookings();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not add bonus'));
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenReceipt = async (bookingId) => {
    try {
      const res = await bookingsApi.getReceipt(bookingId);
      setReceipt(res.data.receipt);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to fetch receipt'));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
        Manage Bookings &amp; UPI Payments
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Generate Start/End OTPs for on-site attendance and pay via Razorpay UPI when work ends.
      </p>

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card h-36 animate-pulse bg-slate-100 dark:bg-slate-900" />
        ) : bookings.length === 0 ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            No active bookings yet. Post a job to hire nearby verified workers.
          </div>
        ) : (
          bookings.map((bk) => {
            const otpData = generatedOtps[bk._id];
            return (
              <div key={bk._id} className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                      {bk.status}
                    </span>
                    <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                      {bk.job?.title || 'Booking'}
                    </h2>
                    <p className="text-sm text-slate-500">
                      Worker: {bk.worker?.name || bk.worker?.phone} • Total:{' '}
                      <strong>{formatInr(bk.totalAmount)}</strong> ({bk.durationDays} day(s))
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {bk.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        disabled={busyId === bk._id}
                        onClick={() => handleGenerateOtp(bk._id, 'start')}
                        className="btn-primary px-4 py-2.5 text-sm"
                      >
                        <KeyRound className="h-4 w-4" />
                        <span>Generate Start OTP</span>
                      </button>
                    )}

                    {bk.status === 'STARTED' && (
                      <button
                        type="button"
                        disabled={busyId === bk._id}
                        onClick={() => handleGenerateOtp(bk._id, 'end')}
                        className="btn-primary px-4 py-2.5 text-sm"
                      >
                        <KeyRound className="h-4 w-4" />
                        <span>Generate End OTP</span>
                      </button>
                    )}

                    {bk.status === 'ENDED' && bk.payment?.paymentLinkUrl && (
                      <>
                        {bk.payment.provider === 'razorpay' ? (
                          <a
                            href={bk.payment.paymentLinkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-primary px-4 py-2.5 text-sm"
                          >
                            <ExternalLink className="h-4 w-4" />
                            <span>Pay {formatInr(bk.totalAmount)} via UPI</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === bk._id}
                            onClick={() => handleMockPay(bk)}
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                          >
                            <Wallet className="h-4 w-4" />
                            <span>Complete UPI Payment ({formatInr(bk.totalAmount)})</span>
                          </button>
                        )}
                      </>
                    )}

                    {bk.status === 'PAID' && (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        Paid ({bk.payment?.paymentId})
                      </span>
                    )}
                  </div>
                </div>

                {otpData && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/50">
                    <p className="text-xs font-bold uppercase text-amber-800 dark:text-amber-300">
                      Share {otpData.kind.toUpperCase()} OTP with worker on-site:
                    </p>
                    <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.3em] text-slate-900 dark:text-white">
                      {otpData.otp}
                    </p>
                  </div>
                )}

                {['CONFIRMED', 'STARTED'].includes(bk.status) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                    <PlusCircle className="h-4 w-4 text-[#CA8A04]" />
                    <input
                      type="number"
                      min={1}
                      placeholder="Bonus / Overtime ₹"
                      value={bonusInputs[bk._id]?.amount || ''}
                      onChange={(e) =>
                        setBonusInputs((prev) => ({
                          ...prev,
                          [bk._id]: { ...prev[bk._id], amount: e.target.value },
                        }))
                      }
                      className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Reason (optional)"
                      value={bonusInputs[bk._id]?.reason || ''}
                      onChange={(e) =>
                        setBonusInputs((prev) => ({
                          ...prev,
                          [bk._id]: { ...prev[bk._id], reason: e.target.value },
                        }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      disabled={busyId === bk._id}
                      onClick={() => handleAddBonus(bk._id)}
                      className="rounded-lg bg-[#FFCA20] px-3 py-1.5 text-xs font-bold text-[#141414]"
                    >
                      Save Bonus
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                  <span className="text-slate-500">
                    {bk.bonusAmountInr > 0
                      ? `Includes ₹${bk.bonusAmountInr} bonus (${bk.bonusReason || 'Overtime'})`
                      : `Check-ins recorded: ${bk.dailyCheckIns?.length || 0}`}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(bk.worker?._id || bk.worker) && (
                      <Link
                        to={`/chat?userId=${bk.worker?._id || bk.worker}&bookingId=${bk._id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:border-[#FFCA20] dark:border-slate-700 dark:text-slate-200"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-[#CA8A04]" />
                        Message Worker
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenReceipt(bk._id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:border-[#FFCA20] dark:border-slate-700 dark:text-slate-200"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Receipt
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
                <p className="text-xs font-bold uppercase text-[#CA8A04]">Booking Receipt</p>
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
                <p><strong>Bonus / Overtime:</strong> ₹{receipt.bonusAmountInr} ({receipt.bonusReason})</p>
              )}
              <p className="border-t border-neutral-200 pt-2 font-display text-lg font-extrabold dark:border-neutral-800">
                Total: ₹{receipt.totalAmountInr}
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
