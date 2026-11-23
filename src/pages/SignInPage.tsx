import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  CheckSquare, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  MessageSquare, 
  CheckCircle2, 
  FileText,
  AlertCircle,
  Mail,
  ArrowLeft,
  Check,
  X,
  Lock,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';

type AuthMode = 'main' | 'email' | 'signup' | 'forgot' | 'reset';

interface PasswordRequirements {
  length: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
}

const checkPassword = (pwd: string): PasswordRequirements => {
  return {
    length: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
    hasSpecial: /[!@#$%^&*(),.?":{}|<>_\-+=~`]/.test(pwd),
  };
};

const getStrength = (reqs: PasswordRequirements): { score: number; label: string; color: string; width: string } => {
  const met = Object.values(reqs).filter(Boolean).length;
  if (met <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500', width: 'w-1/4' };
  if (met <= 3) return { score: 2, label: 'Fair', color: 'bg-amber-500', width: 'w-2/4' };
  if (met === 4) return { score: 3, label: 'Good', color: 'bg-blue-500', width: 'w-3/4' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500', width: 'w-full' };
};

export const SignInPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlMode = searchParams.get('mode');
  const oauthError = searchParams.get('oauth_error');

  const { 
    signInWithGoogle, 
    signInWithEmail, 
    signUpWithEmail, 
    resendConfirmationEmail,
    resetPassword, 
    updateUserPassword,
    showToast 
  } = useApp();

  const [mode, setMode] = useState<AuthMode>(() => {
    if (urlMode === 'reset') return 'reset';
    return 'main';
  });

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Password visibility
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // States
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [canResendEmail, setCanResendEmail] = useState(false);
  const [isResending, setIsResending] = useState(false);

  // Synchronize url mode
  useEffect(() => {
    if (urlMode === 'reset') {
      setMode('reset');
    }
  }, [urlMode]);

  // Synchronize oauth error from URL if redirected from AuthCallback
  useEffect(() => {
    if (oauthError) {
      setAuthError(oauthError);
    }
  }, [oauthError]);

  // Clear errors on mode switch
  const switchMode = (newMode: AuthMode) => {
    setAuthError('');
    setResetMessage('');
    setCanResendEmail(false);
    setMode(newMode);
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      setAuthError('Please enter your email address to resend confirmation.');
      return;
    }
    setIsResending(true);
    try {
      const res = await resendConfirmationEmail(email.trim());
      if (res.error) {
        setAuthError(res.error);
      } else {
        setResetMessage('Confirmation email resent! Please check your inbox and spam folder.');
        setCanResendEmail(false);
        setAuthError('');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Could not resend confirmation email.');
    } finally {
      setIsResending(false);
    }
  };

  // Password requirement evaluations
  const passwordReqs = checkPassword(password);
  const isPasswordValid = Object.values(passwordReqs).every(Boolean);
  const strength = getStrength(passwordReqs);
  const doPasswordsMatch = password && confirmPassword ? password === confirmPassword : false;

  // Google OAuth
  const handleGoogleSignIn = async () => {
    setAuthError('');
    setIsLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res?.error) {
        setAuthError(res.error);
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Google sign-in could not be completed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Email Sign In
  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setCanResendEmail(false);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setAuthError('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await signInWithEmail(email.trim(), password);
      if (res.error) {
        setAuthError(res.error);
        if (res.isEmailUnconfirmed) {
          setCanResendEmail(true);
        }
        return;
      }
      if (res.registered) {
        navigate('/chat', { replace: true });
      } else {
        navigate('/register', { replace: true });
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  // Email Sign Up (Create Account)
  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setCanResendEmail(false);

    if (!fullName.trim()) {
      setAuthError('Please enter your full name.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    if (!isPasswordValid) {
      setAuthError('Please make sure your password satisfies all security requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await signUpWithEmail(email.trim(), password, fullName.trim());
      if (res.error) {
        setAuthError(res.error);
        return;
      }
      if (res.needsEmailConfirmation) {
        setResetMessage('Account created! Please check your email inbox to confirm your account before signing in.');
        setCanResendEmail(true);
        return;
      }
      navigate('/register', { replace: true });
    } catch (err: any) {
      setAuthError(err?.message || 'Account creation failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot Password
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!email.trim()) {
      setAuthError('Please enter your email to receive a password reset link.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resetPassword(email.trim());
      if (res.error) {
        setAuthError(res.error);
      } else {
        setResetMessage('If an account exists, a password reset link has been sent to your email.');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Could not send password reset email.');
    } finally {
      setIsLoading(false);
    }
  };

  // Set New Password
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!isPasswordValid) {
      setAuthError('Please satisfy all password security requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await updateUserPassword(password);
      if (res.error) {
        setAuthError(res.error);
      } else {
        showToast('Password updated successfully!', 'success');
        navigate('/chat', { replace: true });
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Failed to update password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--color-bg)]">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-4xl bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
          
          {/* Left Green Panel (Preserved 100%) */}
          <div className="bg-[#1F6B4A] text-[#FBF8F1] p-8 sm:p-12 flex flex-col justify-between">
            <div>
              <Link to="/" className="inline-flex items-center gap-2.5 mb-8">
                <div className="w-9 h-9 rounded-xl bg-[#FBF8F1] text-[#1F6B4A] flex items-center justify-center font-bold">
                  <CheckSquare className="w-5 h-5 text-[#1F6B4A]" />
                </div>
                <span className="font-extrabold text-xl text-[#FBF8F1] tracking-tight">
                  Scheme Saathi
                </span>
              </Link>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#FBF8F1] leading-tight mb-4">
                Find government schemes you qualify for
              </h2>
              <p className="text-sm text-[#FBF8F1]/80 leading-relaxed mb-8">
                Your digital citizen guide for state and central government benefits with verified rules and direct official portal links.
              </p>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <MessageSquare className="w-4 h-4 text-[#E0A030]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#FBF8F1]">Ask in your language</h3>
                    <p className="text-xs text-[#FBF8F1]/70">English, Hindi, Kannada, Tamil and more supported.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-4 h-4 text-[#E0A030]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#FBF8F1]">Check eligibility in a few questions</h3>
                    <p className="text-xs text-[#FBF8F1]/70">Deterministic criteria based on your occupation and income.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText className="w-4 h-4 text-[#E0A030]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#FBF8F1]">Get documents and the official link</h3>
                    <p className="text-xs text-[#FBF8F1]/70">Zero middle-men. Directly visit verified .gov.in portals.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 text-xs text-[#FBF8F1]/60">
              Free, secure, and privacy-respecting.
            </div>
          </div>

          {/* Right Panel */}
          <div className="p-8 sm:p-12 flex flex-col justify-center bg-[var(--color-surface)]">
            
            {/* Global Error Banner */}
            {authError && (
              <div className="p-3.5 mb-5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-300">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{authError}</span>
                </div>
                {canResendEmail && (
                  <div className="mt-2.5 pt-2 border-t border-rose-200 dark:border-rose-800/60 pl-6">
                    <button
                      type="button"
                      disabled={isResending}
                      onClick={handleResendConfirmation}
                      className="font-bold underline text-rose-900 dark:text-rose-200 hover:opacity-80 disabled:opacity-50 cursor-pointer"
                    >
                      {isResending ? 'Resending email...' : 'Resend confirmation email'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Global Info/Success Message */}
            {resetMessage && (
              <div className="p-3.5 mb-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <span className="leading-relaxed">{resetMessage}</span>
              </div>
            )}

            {/* =========================================================================
                MODE 1: MAIN DEFAULT SIGN-IN VIEW
               ========================================================================= */}
            {mode === 'main' && (
              <div>
                <div className="mb-6">
                  <h1 className="text-2xl font-black text-[var(--color-text)]">
                    Welcome back
                  </h1>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    Sign in to access your chat history and saved schemes.
                  </p>
                </div>

                <div className="space-y-3.5">
                  {/* 1. Continue with Google (Primary Option) */}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-3 py-3.5 px-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-60 disabled:cursor-not-allowed text-[var(--color-text)] font-semibold text-sm transition-all shadow-xs hover:shadow-sm cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.15z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.97 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </button>

                  {/* 2. Continue with Email (Smaller Option below divider) */}
                </div>

                {/* Divider */}
                <div className="relative my-6 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[var(--color-border-subtle)]" />
                  </div>
                  <span className="relative px-3 bg-[var(--color-surface)] text-xs text-[var(--color-muted)] uppercase tracking-wider font-medium">
                    or
                  </span>
                </div>

                {/* Continue with Email (Smaller Option below) */}
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => switchMode('email')}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-[var(--color-border)] hover:border-[var(--color-primary)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-[var(--color-muted)]" />
                  <span>Continue with Email & Password</span>
                </button>

                {/* Create Account Link */}
                <div className="mt-8 text-center text-xs text-[var(--color-muted)]">
                  New here?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-bold text-[var(--color-primary)] hover:underline cursor-pointer"
                  >
                    Create account
                  </button>
                </div>
              </div>
            )}

            {/* =========================================================================
                MODE 2: EMAIL LOGIN (Existing users)
               ========================================================================= */}
            {mode === 'email' && (
              <div>
                <button
                  type="button"
                  onClick={() => switchMode('main')}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] mb-6 font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to all options</span>
                </button>

                <div className="mb-6">
                  <h1 className="text-2xl font-black text-[var(--color-text)]">
                    Sign in with email
                  </h1>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    Enter your registered email and password.
                  </p>
                </div>

                <form onSubmit={handleEmailSignIn} className="space-y-4" noValidate>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      Email address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.in"
                      autoFocus
                      className="w-full p-3 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-[var(--color-text)]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs text-[var(--color-primary)] hover:underline font-medium cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full p-3 pr-10 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)] p-1 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full mt-2 py-3 px-4 rounded-xl bg-[var(--color-accent)] hover:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed text-[#1B2A22] font-bold text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-[#1B2A22] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Sign in</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 text-center text-xs text-[var(--color-muted)]">
                  Don't have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-bold text-[var(--color-primary)] hover:underline cursor-pointer"
                  >
                    Create account
                  </button>
                </div>
              </div>
            )}

            {/* =========================================================================
                MODE 5: CREATE ACCOUNT (With Strong Password Validation)
               ========================================================================= */}
            {mode === 'signup' && (
              <div>
                <button
                  type="button"
                  onClick={() => switchMode('main')}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] mb-6 font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to sign in</span>
                </button>

                <div className="mb-5">
                  <h1 className="text-2xl font-black text-[var(--color-text)]">
                    Create your account
                  </h1>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    Sign up with your email to discover and bookmark schemes.
                  </p>
                </div>

                <form onSubmit={handleEmailSignUp} className="space-y-3.5" noValidate>
                  {/* Full Name */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Asha Verma"
                      autoFocus
                      className="w-full p-2.5 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      Email address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.in"
                      className="w-full p-2.5 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full p-2.5 pr-10 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)] p-1 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Password Strength Meter */}
                    {password && (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[var(--color-muted)] font-medium">Strength:</span>
                          <span className="font-bold text-[var(--color-text)]">{strength.label}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--color-border)] rounded-full overflow-hidden">
                          <div className={`h-full ${strength.color} ${strength.width} transition-all duration-200`} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live Password Checklist */}
                  {password && (
                    <div className="p-3 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)] space-y-1.5 text-xs">
                      <p className="font-bold text-[11px] text-[var(--color-text)] mb-1">
                        Password requirements:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
                        <span className={`flex items-center gap-1.5 ${passwordReqs.length ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.length ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>At least 8 characters</span>
                        </span>
                        <span className={`flex items-center gap-1.5 ${passwordReqs.hasUpper ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasUpper ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One uppercase letter</span>
                        </span>
                        <span className={`flex items-center gap-1.5 ${passwordReqs.hasLower ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasLower ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One lowercase letter</span>
                        </span>
                        <span className={`flex items-center gap-1.5 ${passwordReqs.hasNumber ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasNumber ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One number</span>
                        </span>
                        <span className={`flex items-center gap-1.5 sm:col-span-2 ${passwordReqs.hasSpecial ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasSpecial ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One special character (!@#$%...)</span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full p-2.5 pr-10 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)] p-1 cursor-pointer"
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {confirmPassword && (
                      <p className={`text-[11px] mt-1 flex items-center gap-1 font-medium ${doPasswordsMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {doPasswordsMatch ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Passwords match</span>
                          </>
                        ) : (
                          <>
                            <X className="w-3 h-3" />
                            <span>Passwords do not match</span>
                          </>
                        )}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || !isPasswordValid || !doPasswordsMatch}
                    className="w-full mt-2 py-3 px-4 rounded-xl bg-[var(--color-accent)] hover:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed text-[#1B2A22] font-bold text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-[#1B2A22] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Create account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-4 text-center text-xs text-[var(--color-muted)]">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('main')}
                    className="font-bold text-[var(--color-primary)] hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              </div>
            )}

            {/* =========================================================================
                MODE 6: FORGOT PASSWORD
               ========================================================================= */}
            {mode === 'forgot' && (
              <div>
                <button
                  type="button"
                  onClick={() => switchMode('email')}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] mb-6 font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to email sign in</span>
                </button>

                <div className="mb-6">
                  <h1 className="text-2xl font-black text-[var(--color-text)]">
                    Reset your password
                  </h1>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    Enter your registered email address and we will send you a reset link.
                  </p>
                </div>

                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      Email address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.in"
                      autoFocus
                      className="w-full p-3 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full mt-2 py-3 px-4 rounded-xl bg-[var(--color-accent)] hover:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed text-[#1B2A22] font-bold text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-[#1B2A22] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Send reset link</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

            {/* =========================================================================
                MODE 7: RESET / NEW PASSWORD (Triggered via reset link)
               ========================================================================= */}
            {mode === 'reset' && (
              <div>
                <div className="mb-6">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-700 dark:text-emerald-300 mb-3">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h1 className="text-2xl font-black text-[var(--color-text)]">
                    Set new password
                  </h1>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    Choose a new strong password for your Scheme Saathi account.
                  </p>
                </div>

                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter new password"
                        autoFocus
                        className="w-full p-3 pr-10 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)] p-1 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Password Strength Meter */}
                    {password && (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[var(--color-muted)] font-medium">Strength:</span>
                          <span className="font-bold text-[var(--color-text)]">{strength.label}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--color-border)] rounded-full overflow-hidden">
                          <div className={`h-full ${strength.color} ${strength.width} transition-all duration-200`} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Checklist */}
                  {password && (
                    <div className="p-3 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)] space-y-1.5 text-xs">
                      <p className="font-bold text-[11px] text-[var(--color-text)] mb-1">
                        Password requirements:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
                        <span className={`flex items-center gap-1.5 ${passwordReqs.length ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.length ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>At least 8 characters</span>
                        </span>
                        <span className={`flex items-center gap-1.5 ${passwordReqs.hasUpper ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasUpper ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One uppercase letter</span>
                        </span>
                        <span className={`flex items-center gap-1.5 ${passwordReqs.hasLower ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasLower ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One lowercase letter</span>
                        </span>
                        <span className={`flex items-center gap-1.5 ${passwordReqs.hasNumber ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasNumber ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One number</span>
                        </span>
                        <span className={`flex items-center gap-1.5 sm:col-span-2 ${passwordReqs.hasSpecial ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--color-muted)]'}`}>
                          {passwordReqs.hasSpecial ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 text-center">•</span>}
                          <span>One special character (!@#$%...)</span>
                        </span>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full p-3 pr-10 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)] p-1 cursor-pointer"
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {confirmPassword && (
                      <p className={`text-[11px] mt-1 flex items-center gap-1 font-medium ${doPasswordsMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {doPasswordsMatch ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Passwords match</span>
                          </>
                        ) : (
                          <>
                            <X className="w-3 h-3" />
                            <span>Passwords do not match</span>
                          </>
                        )}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || !isPasswordValid || !doPasswordsMatch}
                    className="w-full mt-2 py-3 px-4 rounded-xl bg-[var(--color-accent)] hover:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed text-[#1B2A22] font-bold text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-[#1B2A22] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Update password</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* Footer Disclaimer */}
      <footer className="py-4 text-center text-xs text-[var(--color-muted)] border-t border-[var(--color-border-subtle)]">
        Informational service. Apply on the official government portal.
      </footer>
    </div>
  );
};
