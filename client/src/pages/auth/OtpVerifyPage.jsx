import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle2, KeyRound, RefreshCw } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi, extractApiErrorMessage } from '../../services/api';
import { getDashboardPathForRole } from '../../components/ProtectedRoute';

const verifySchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit OTP'),
  name: z.string().trim().max(80).optional(),
});

export const OtpVerifyPage = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { completeLogin } = useAuth();

  const state = location.state;
  const [devOtp, setDevOtp] = useState(state?.devOtp || null);
  const [cooldown, setCooldown] = useState(state?.resendCooldownSeconds || 45);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(verifySchema),
    defaultValues: { otp: '', name: '' },
  });

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!state?.phone) {
    return <Navigate to="/login" replace />;
  }

  const onSubmit = async (values) => {
    setVerifying(true);
    try {
      const payload = {
        phone: state.phone,
        otp: values.otp,
        role: state.role,
        preferredLanguage: 'en',
        ...(values.name ? { name: values.name } : {}),
      };
      const res = await authApi.verifyOtp(payload);
      completeLogin(res.data);
      toast.success(res.message || 'Welcome to ChowkConnect!');
      navigate(getDashboardPathForRole(res.data.user.role), { replace: true });
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Invalid OTP'));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await authApi.requestOtp({ phone: state.phone, role: state.role });
      setCooldown(res.data.resendCooldownSeconds || 45);
      setDevOtp(res.data.devOtp || null);
      toast.success('New OTP sent');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to resend OTP'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:py-12">
      <div className="card p-6 sm:p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t('auth.changePhone')}</span>
        </Link>

        <h1 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">
          {t('auth.otpTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          {t('auth.otpSentTo')} <strong className="text-slate-900 dark:text-white">{state.phone}</strong>
        </p>

        {devOtp && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
            <strong>Development OTP Adapter:</strong> Use code{' '}
            <code className="rounded bg-amber-200/60 px-2 py-0.5 font-mono text-base font-bold dark:bg-amber-900">
              {devOtp}
            </code>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="otp"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {t('auth.otpLabel')}
            </label>
            <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
              <span className="px-3.5 text-brand-600">
                <KeyRound className="h-5 w-5" />
              </span>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="••••••"
                className="w-full bg-transparent py-3.5 pr-4 font-mono text-2xl font-bold tracking-[0.4em] text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                {...register('otp')}
              />
            </div>
            {errors.otp && (
              <p className="mt-1.5 text-sm font-medium text-rose-600">{errors.otp.message}</p>
            )}
          </div>

          {!state.isExistingUser && (
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                {t('auth.nameOptional')}
              </label>
              <input
                id="name"
                type="text"
                placeholder="e.g. Ramesh Kumar"
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                {...register('name')}
              />
            </div>
          )}

          <button type="submit" disabled={verifying} className="btn-primary min-h-[54px] w-full">
            <CheckCircle2 className="h-5 w-5" />
            <span>{verifying ? t('auth.verifying') : t('auth.verifyAndContinue')}</span>
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center">
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0 || resending}
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-700 disabled:cursor-not-allowed disabled:text-slate-400 dark:text-brand-400"
          >
            <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
            {cooldown > 0 ? (
              <span>
                {t('auth.resendIn')} {cooldown}s
              </span>
            ) : (
              <span>{t('auth.resendOtp')}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
