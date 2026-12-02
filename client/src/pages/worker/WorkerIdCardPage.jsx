import { useEffect, useState } from 'react';
import { Award, CheckCircle2, MapPin, Printer, ShieldCheck, Star } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { workerApi } from '../../services/api';

export const WorkerIdCardPage = () => {
  const { id } = useParams();
  const toast = useToast();
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = id ? await workerApi.verifyCard(id) : await workerApi.getMyIdCard();
        setCard(res.data.card);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Unable to load Digital Worker ID Card.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, toast]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-neutral-500">
        Generating verified digital ID card...
      </div>
    );
  }

  if (!card) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="font-bold text-[#141414] dark:text-white">
          Please complete your Worker Profile first to generate your ID card.
        </p>
        <Link to="/worker/profile" className="cc-btn-primary mt-4 inline-flex px-5 py-2.5 text-sm">
          Complete Worker Profile
        </Link>
      </div>
    );
  }

  const verifyUrl = `${window.location.origin}/verify-card/${card.profileId || card.cardId}`;

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <div>
          <span className="cc-pill">Scannable Trust Identity</span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#141414] dark:text-white">
            Digital Worker ID Card
          </h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="cc-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          <Printer className="h-4 w-4" />
          Print ID Card
        </button>
      </div>

      {/* ID Card */}
      <div className="overflow-hidden rounded-3xl border-2 border-[#141414] bg-white shadow-xl dark:border-[#FFCA20] dark:bg-[#141414]">
        <div className="flex items-center justify-between bg-[#141414] px-6 py-4 text-white">
          <div>
            <p className="font-display text-lg font-extrabold text-[#FFCA20]">ChowkConnect</p>
            <p className="text-[11px] uppercase tracking-widest text-neutral-300">
              Verified Workforce Identity
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
              card.isVerified ? 'bg-emerald-500 text-white' : 'bg-[#FFCA20] text-[#141414]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {card.isVerified ? 'KYC VERIFIED' : card.verificationStatus?.toUpperCase()}
          </span>
        </div>

        <div className="grid gap-5 p-6 sm:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-4">
              {card.profileImage ? (
                <img
                  src={card.profileImage}
                  alt={card.displayName}
                  className="h-20 w-20 rounded-2xl object-cover ring-2 ring-[#FFCA20]"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#FFCA20] font-display text-2xl font-extrabold text-[#141414]">
                  {card.displayName?.charAt(0)?.toUpperCase() || 'W'}
                </div>
              )}
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#141414] dark:text-white">
                  {card.displayName}
                </h2>
                <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {card.headline || (card.skills || []).map((s) => s.toUpperCase()).join(' • ')}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
                  <MapPin className="h-3.5 w-3.5 text-[#CA8A04]" />
                  {card.locality?.area || card.locality?.city || 'India'}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-neutral-50 p-3 text-center dark:bg-neutral-900">
              <div>
                <p className="text-[11px] text-neutral-500">Daily Rate</p>
                <p className="font-display text-sm font-extrabold text-[#141414] dark:text-white">
                  ₹{card.dailyRate}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-neutral-500">Rating</p>
                <p className="flex items-center justify-center gap-1 font-display text-sm font-extrabold text-[#141414] dark:text-white">
                  <Star className="h-3.5 w-3.5 fill-[#FFCA20] text-[#FFCA20]" />
                  {card.averageRating?.toFixed(1) || 'New'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-neutral-500">Trust</p>
                <p className="font-display text-sm font-extrabold text-emerald-600">
                  {card.trustScore || 0}/100
                </p>
              </div>
            </div>

            {card.badges?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {card.badges.map((b) => (
                  <span
                    key={b}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFCA20]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#141414] dark:text-[#FFCA20]"
                  >
                    <Award className="h-3 w-3 text-[#CA8A04]" />
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white p-3 dark:border-neutral-800">
            <QRCodeSVG value={verifyUrl} size={132} />
            <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Scan to Verify
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-6 py-3 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900">
          <span>Card ID: {card.cardId}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Live Registry Record
          </span>
        </div>
      </div>
    </div>
  );
};
