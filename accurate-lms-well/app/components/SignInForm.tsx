'use client';

import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useAuth } from '../lib/auth-context';

export default function SignInForm({
  compact = false,
  stayOnPage = false,
  onSuccess,
}: {
  compact?: boolean;
  stayOnPage?: boolean;
  onSuccess?: () => void;
}) {
  const { loginWithCredentials, registerLearner } = useAuth();
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prefix = compact ? 'drawer' : 'page';

  const switchMode = (nextMode: 'signin' | 'register') => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result =
      mode === 'signin'
        ? loginWithCredentials(
            identifier,
            password,
            stayOnPage ? { redirectTo: null } : undefined,
          )
        : registerLearner(
            fullName,
            identifier,
            password,
            stayOnPage ? { redirectTo: null } : undefined,
          );

    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onSuccess?.();
  };

  return (
    <div className="w-full">
      <div
        role="tablist"
        aria-label="Account access mode"
        className="mb-5 grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          onClick={() => switchMode('signin')}
          className={`h-8 rounded-md transition-colors ${
            mode === 'signin'
              ? 'bg-white text-[#14161A] shadow-sm font-semibold'
              : 'text-[#6B7280] hover:text-[#14161A]'
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          onClick={() => switchMode('register')}
          className={`h-8 rounded-md transition-colors ${
            mode === 'register'
              ? 'bg-white text-[#14161A] shadow-sm font-semibold'
              : 'text-[#6B7280] hover:text-[#14161A]'
          }`}
        >
          Create account
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-[#C81E2B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {mode === 'register' && (
          <div>
            <label
              htmlFor={`${prefix}-register-name`}
              className="block text-xs font-medium text-[#14161A]"
            >
              Full name
            </label>
            <div className="relative mt-1.5">
              <User
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                strokeWidth={1.5}
              />
              <input
                id={`${prefix}-register-name`}
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your full name"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-[#14161A] placeholder:text-[#6B7280]/70 outline-none transition-colors focus:border-[#C81E2B]"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor={`${prefix}-${mode}-email`}
            className="block text-xs font-medium text-[#14161A]"
          >
            {mode === 'signin' ? 'Email or username' : 'Email address'}
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              strokeWidth={1.5}
            />
            <input
              id={`${prefix}-${mode}-email`}
              type={mode === 'signin' ? 'text' : 'email'}
              autoComplete={mode === 'signin' ? 'username' : 'email'}
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                mode === 'signin' ? 'name@accurategauging.com' : 'you@example.com'
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-[#14161A] placeholder:text-[#6B7280]/70 outline-none transition-colors focus:border-[#C81E2B]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`${prefix}-${mode}-password`}
            className="block text-xs font-medium text-[#14161A]"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              strokeWidth={1.5}
            />
            <input
              id={`${prefix}-${mode}-password`}
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                mode === 'signin' ? 'Enter your password' : 'Minimum 6 characters'
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-10 text-sm text-[#14161A] placeholder:text-[#6B7280]/70 outline-none transition-colors focus:border-[#C81E2B]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-slate-100 hover:text-[#14161A]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {mode === 'register' && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={1.75} />
            <span>
              New learner accounts are enrolled in <strong>GD&amp;T Fundamentals</strong> by default.
            </span>
          </div>
        )}

        <button
          type="submit"
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-5 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
        >
          <span>{mode === 'signin' ? 'Sign in' : 'Create learner account'}</span>
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </form>
    </div>
  );
}
