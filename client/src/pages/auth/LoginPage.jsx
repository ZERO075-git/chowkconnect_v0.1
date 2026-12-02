import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  Briefcase,
  HardHat,
  Lock,
  Mail,
  Phone,
  User,
  Volume2,
} from 'lucide-react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { getDashboardPathForRole } from '../../components/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi, extractApiErrorMessage } from '../../services/api';

const phoneLoginSchema = z.object({
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, '').slice(-10))
    .refine((v) => /^[6-9]\d{9}$/.test(v), {
      message: 'Enter a valid 10-digit Indian mobile number',
    }),
  role: z.enum(['worker', 'hirer']),
});

const emailLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid Gmail or email address'),
  password: z.string().min(1, 'Password is required'),
});

const emailRegisterSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name (min 2 chars)').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid Gmail or email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/\D/g, '').slice(-10) : ''))
    .refine((v) => !v || /^[6-9]\d{9}$/.test(v), {
      message: 'Enter a valid 10-digit Indian mobile number or leave blank',
    }),
  role: z.enum(['worker', 'hirer']),
});

export const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'hirer' ? 'hirer' : 'worker';
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated, user, completeLogin } = useAuth();

  const [authMethod, setAuthMethod] = useState('email'); // 'email' | 'phone'
  const [emailMode, setEmailMode] = useState('login'); // 'login' | 'register'
  const [submitting, setSubmitting] = useState(false);

  const phoneForm = useForm({
    resolver: zodResolver(phoneLoginSchema),
    defaultValues: { phone: '', role: initialRole },
  });

  const emailLoginForm = useForm({
    resolver: zodResolver(emailLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  const emailRegisterForm = useForm({
    resolver: zodResolver(emailRegisterSchema),
    defaultValues: { name: '', email: '', password: '', phone: '', role: initialRole },
  });

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardPathForRole(user.role)} replace />;
  }

  const speakPrompt = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const text =
      authMethod === 'email'
        ? emailMode === 'register'
          ? 'Enter your full name, Gmail address, password, choose Worker or Hirer, and press Create Account.'
          : 'Enter your registered Gmail address and password to log in.'
        : 'Enter your 10 digit mobile number, select Worker or Hirer, and press Send OTP.';
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    window.speechSynthesis.speak(utterance);
  };

  const onPhoneSubmit = async (values) => {
    setSubmitting(true);
    try {
      const fullPhone = `+91${values.phone}`;
      const res = await authApi.requestOtp({ phone: fullPhone, role: values.role });
      toast.success('OTP sent successfully');
      navigate('/verify-otp', {
        state: {
          phone: fullPhone,
          role: res.data.existingRole || values.role,
          isExistingUser: res.data.isExistingUser,
          resendCooldownSeconds: res.data.resendCooldownSeconds,
          devOtp: res.data.devOtp || null,
        },
      });
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to send OTP'));
    } finally {
      setSubmitting(false);
    }
  };

  const onEmailLoginSubmit = async (values) => {
    setSubmitting(true);
    try {
      const res = await authApi.loginEmail(values);
      completeLogin(res.data);
      toast.success('Welcome back to ChowkConnect!');
      navigate(getDashboardPathForRole(res.data.user.role), { replace: true });
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Invalid Gmail or password'));
    } finally {
      setSubmitting(false);
    }
  };

  const onEmailRegisterSubmit = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        name: values.name,
        email: values.email,
        password: values.password,
        role: values.role,
        ...(values.phone ? { phone: `+91${values.phone}` } : {}),
      };
      const res = await authApi.registerEmail(payload);
      completeLogin(res.data);
      toast.success('Account created with Gmail ID!');
      navigate(getDashboardPathForRole(res.data.user.role), { replace: true });
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to register with Gmail ID'));
    } finally {
      setSubmitting(false);
    }
  };

  const phoneRole = phoneForm.watch('role');
  const regRole = emailRegisterForm.watch('role');

  const renderRoleSelector = (currentRole, onSelect) => (
    <div>
      <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
        Choose Your Role
      </span>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelect('worker')}
          className={`flex min-h-[84px] items-start gap-3 rounded-2xl border p-4 text-left transition ${
            currentRole === 'worker'
              ? 'border-[#FFCA20] bg-[#FFFBEB] ring-2 ring-[#FFCA20]/40 dark:border-[#FFCA20] dark:bg-[#FFCA20]/10'
              : 'border-neutral-200 bg-white hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-900'
          }`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFCA20] text-[#141414]">
            <HardHat className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-sm font-bold text-neutral-900 dark:text-white">
              Worker
            </span>
            <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
              Mason, painter, plumber, electrician, helper
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelect('hirer')}
          className={`flex min-h-[84px] items-start gap-3 rounded-2xl border p-4 text-left transition ${
            currentRole === 'hirer'
              ? 'border-[#FFCA20] bg-[#FFFBEB] ring-2 ring-[#FFCA20]/40 dark:border-[#FFCA20] dark:bg-[#FFCA20]/10'
              : 'border-neutral-200 bg-white hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-900'
          }`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#141414] text-white dark:bg-neutral-700">
            <Briefcase className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-sm font-bold text-neutral-900 dark:text-white">
              Hirer
            </span>
            <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
              Household, contractor, local business
            </span>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:py-12">
      <div className="card animate-fade-up p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Sign In or Register
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Continue using your Gmail / Email ID or 10-digit Mobile OTP.
            </p>
          </div>
          <button
            type="button"
            onClick={speakPrompt}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-[#141414] hover:border-[#FFCA20] hover:bg-[#FFFBEB] dark:border-neutral-700 dark:bg-neutral-800 dark:text-[#FFCA20]"
            title="Listen to instructions"
            aria-label="Listen to instructions"
          >
            <Volume2 className="h-5 w-5" />
          </button>
        </div>

        {/* Auth Method Switcher */}
        <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-950">
          <button
            type="button"
            onClick={() => setAuthMethod('email')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
              authMethod === 'email'
                ? 'bg-[#FFCA20] text-[#141414] shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            <Mail className="h-4 w-4" />
            <span>Gmail / Email</span>
          </button>
          <button
            type="button"
            onClick={() => setAuthMethod('phone')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
              authMethod === 'phone'
                ? 'bg-[#FFCA20] text-[#141414] shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            <Phone className="h-4 w-4" />
            <span>Mobile OTP</span>
          </button>
        </div>

        {authMethod === 'email' ? (
          <div className="mt-6">
            <div className="mb-5 flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                {emailMode === 'login' ? 'Log in with Gmail ID' : 'Create new account with Gmail ID'}
              </span>
              <button
                type="button"
                onClick={() => setEmailMode((m) => (m === 'login' ? 'register' : 'login'))}
                className="text-sm font-bold text-[#B45309] hover:underline dark:text-[#FFCA20]"
              >
                {emailMode === 'login' ? 'New user? Register' : 'Have an account? Sign In'}
              </button>
            </div>

            {emailMode === 'login' ? (
              <form
                onSubmit={emailLoginForm.handleSubmit(onEmailLoginSubmit)}
                className="space-y-5"
              >
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Gmail / Email ID
                  </label>
                  <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white px-3.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
                    <Mail className="h-4 w-4 text-brand-600" />
                    <input
                      id="login-email"
                      type="email"
                      placeholder="yourname@gmail.com"
                      className="w-full bg-transparent px-3 py-3 text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                      {...emailLoginForm.register('email')}
                    />
                  </div>
                  {emailLoginForm.formState.errors.email && (
                    <p className="mt-1.5 text-sm font-medium text-rose-600">
                      {emailLoginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Password
                  </label>
                  <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white px-3.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
                    <Lock className="h-4 w-4 text-brand-600" />
                    <input
                      id="login-password"
                      type="password"
                      placeholder="Enter your password"
                      className="w-full bg-transparent px-3 py-3 text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                      {...emailLoginForm.register('password')}
                    />
                  </div>
                  {emailLoginForm.formState.errors.password && (
                    <p className="mt-1.5 text-sm font-medium text-rose-600">
                      {emailLoginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <button type="submit" disabled={submitting} className="btn-primary min-h-[54px] w-full">
                  <span>{submitting ? 'Signing In...' : 'Sign In with Gmail'}</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </form>
            ) : (
              <form
                onSubmit={emailRegisterForm.handleSubmit(onEmailRegisterSubmit)}
                className="space-y-5"
              >
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Full Name
                  </label>
                  <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white px-3.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
                    <User className="h-4 w-4 text-brand-600" />
                    <input
                      id="reg-name"
                      type="text"
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full bg-transparent px-3 py-3 text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                      {...emailRegisterForm.register('name')}
                    />
                  </div>
                  {emailRegisterForm.formState.errors.name && (
                    <p className="mt-1.5 text-sm font-medium text-rose-600">
                      {emailRegisterForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Gmail / Email ID
                  </label>
                  <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white px-3.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
                    <Mail className="h-4 w-4 text-brand-600" />
                    <input
                      id="reg-email"
                      type="email"
                      placeholder="yourname@gmail.com"
                      className="w-full bg-transparent px-3 py-3 text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                      {...emailRegisterForm.register('email')}
                    />
                  </div>
                  {emailRegisterForm.formState.errors.email && (
                    <p className="mt-1.5 text-sm font-medium text-rose-600">
                      {emailRegisterForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Create Password
                  </label>
                  <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white px-3.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
                    <Lock className="h-4 w-4 text-brand-600" />
                    <input
                      id="reg-password"
                      type="password"
                      placeholder="Minimum 6 characters"
                      className="w-full bg-transparent px-3 py-3 text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                      {...emailRegisterForm.register('password')}
                    />
                  </div>
                  {emailRegisterForm.formState.errors.password && (
                    <p className="mt-1.5 text-sm font-medium text-rose-600">
                      {emailRegisterForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Mobile Number (Optional)
                  </label>
                  <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
                    <span className="border-r border-slate-200 px-3.5 py-3 text-sm font-bold text-slate-700 dark:border-slate-800 dark:text-slate-200">
                      +91
                    </span>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="9876543210"
                      className="w-full bg-transparent px-3 py-3 text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                      {...emailRegisterForm.register('phone')}
                    />
                  </div>
                  {emailRegisterForm.formState.errors.phone && (
                    <p className="mt-1.5 text-sm font-medium text-rose-600">
                      {emailRegisterForm.formState.errors.phone.message}
                    </p>
                  )}
                </div>

                {renderRoleSelector(regRole, (r) => emailRegisterForm.setValue('role', r))}

                <button type="submit" disabled={submitting} className="btn-primary min-h-[54px] w-full">
                  <span>{submitting ? 'Creating Account...' : 'Register with Gmail'}</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={phoneForm.handleSubmit(onPhoneSubmit)} className="mt-6 space-y-6">
            <div>
              <label
                htmlFor="phone"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Mobile Number
              </label>
              <div className="mt-2 flex items-center rounded-xl border border-slate-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950">
                <span className="flex items-center gap-1.5 border-r border-slate-200 px-3.5 py-3.5 text-base font-bold text-slate-700 dark:border-slate-800 dark:text-slate-200">
                  <Phone className="h-4 w-4 text-brand-600" />
                  +91
                </span>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                  className="w-full bg-transparent px-4 py-3.5 text-lg font-semibold tracking-wider text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                  {...phoneForm.register('phone')}
                />
              </div>
              {phoneForm.formState.errors.phone && (
                <p className="mt-1.5 text-sm font-medium text-rose-600">
                  {phoneForm.formState.errors.phone.message}
                </p>
              )}
            </div>

            {renderRoleSelector(phoneRole, (r) => phoneForm.setValue('role', r))}

            <button type="submit" disabled={submitting} className="btn-primary min-h-[54px] w-full">
              <span>{submitting ? 'Sending OTP...' : 'Send OTP'}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
