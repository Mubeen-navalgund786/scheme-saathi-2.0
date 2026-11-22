import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CheckSquare, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { INDIAN_STATES_AND_UTS, CITIZEN_CATEGORIES, OCCUPATIONS } from '../data/indianStates';
import { SupportedLanguage } from '../types';
import { LANGUAGE_OPTIONS } from '../lib/translations';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthLoading, registerUser, language: globalLanguage, setLanguage: setGlobalLanguage, t } = useApp();

  const isEmailFromAuth = Boolean(user?.email && user.email.includes('@'));

  const [name, setName] = useState(user?.name && user.name !== 'Citizen' ? user.name : '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone ? user.phone.replace(/^\+91/, '') : '');
  const [state, setState] = useState(user?.state || 'Uttar Pradesh');
  const [language, setLanguage] = useState<SupportedLanguage>(user?.language || globalLanguage || 'English');
  const [age, setAge] = useState<string>(user?.age ? String(user.age) : '');
  const [occupation, setOccupation] = useState<string>(user?.occupation || '');
  const [categories, setCategories] = useState<string[]>(user?.categories?.length ? user.categories : []);
  const [notifyInApp, setNotifyInApp] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [stateError, setStateError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If the user is already registered, redirect to /chat
  useEffect(() => {
    if (!isAuthLoading && user && user.registered) {
      navigate('/chat', { replace: true });
    }
  }, [user, isAuthLoading, navigate]);

  // Sync state if user loads after mount
  useEffect(() => {
    if (user) {
      if (user.name && user.name !== 'Citizen' && !name) {
        setName(user.name);
      }
      if (user.email && !email) {
        setEmail(user.email);
      }
      if (user.phone && !phone) {
        setPhone(user.phone.replace(/^\+91/, ''));
      }
      if (user.language) {
        setLanguage(user.language);
      }
    }
  }, [user]);

  const toggleCategory = (catId: string) => {
    setCategoryError('');
    setCategories((prev) =>
      prev.includes(catId) ? prev.filter((c) => c !== catId) : [...prev, catId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    let hasError = false;

    if (!name.trim()) {
      setNameError('Full name is required.');
      hasError = true;
    } else {
      setNameError('');
    }

    if (!state.trim()) {
      setStateError('State is required.');
      hasError = true;
    } else {
      setStateError('');
    }

    if (!isEmailFromAuth && email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setEmailError('Please enter a valid email address.');
        hasError = true;
      } else {
        setEmailError('');
      }
    }

    if (phone.trim()) {
      const cleanDigits = phone.replace(/\D/g, '');
      if (cleanDigits.length !== 10) {
        setPhoneError('Please enter a valid 10-digit Indian mobile number.');
        hasError = true;
      } else {
        setPhoneError('');
      }
    }

    if (categories.length === 0) {
      setCategoryError('Please select at least one category.');
      hasError = true;
    } else {
      setCategoryError('');
    }

    if (hasError || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const formattedPhone = phone.trim()
        ? `+91${phone.replace(/\D/g, '')}`
        : undefined;

      const formattedAge = age.trim() ? parseInt(age.trim(), 10) : undefined;

      await registerUser({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: formattedPhone,
        state: state.trim(),
        language,
        categories,
        notifyInApp,
        notifyEmail,
        age: formattedAge,
        occupation: occupation || undefined,
      });

      navigate('/chat', { replace: true });
    } catch (err: any) {
      setSubmitError(err?.message || 'Could not complete registration. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto w-full">
        {/* Brand header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-xl bg-[#1F6B4A] flex items-center justify-center text-[#FBF8F1]">
              <CheckSquare className="w-5 h-5 text-[#FBF8F1]" />
            </div>
            <span className="font-extrabold text-2xl text-[var(--color-text)] tracking-tight">
              Scheme Saathi
            </span>
          </div>
          <p className="text-xs text-[var(--color-muted)]">Step 1 of 1 · Citizen Onboarding</p>
        </div>

        {/* Card */}
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl shadow-xl p-6 sm:p-10">
          <div className="mb-8">
            <h1 className="text-2xl font-black text-[var(--color-text)]">
              Tell us about you
            </h1>
            <p className="text-sm text-[var(--color-muted)] mt-1.5">
              Pick your categories to get alerts about schemes meant for you.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Full Name */}
            <div>
              <label
                htmlFor="register-name"
                className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)] mb-1.5"
              >
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="register-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError('');
                }}
                placeholder="e.g. Asha Verma"
                className={`w-full p-3.5 text-sm rounded-xl border bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 ${
                  nameError
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-[var(--color-border)] focus:ring-[var(--color-primary)]'
                }`}
                aria-describedby={nameError ? 'name-error' : undefined}
              />
              {nameError && (
                <p id="name-error" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{nameError}</span>
                </p>
              )}
            </div>

            {/* Email and Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="register-email"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)]"
                  >
                    Email Address
                  </label>
                  {isEmailFromAuth && (
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Verified</span>
                    </span>
                  )}
                </div>
                <input
                  id="register-email"
                  type="email"
                  value={email}
                  disabled={isEmailFromAuth}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  placeholder="e.g. asha.verma@example.in"
                  className={`w-full p-3.5 text-sm rounded-xl border bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 ${
                    isEmailFromAuth ? 'opacity-80 cursor-not-allowed bg-[var(--color-surface)] border-[var(--color-border-subtle)]' : ''
                  } ${
                    emailError
                      ? 'border-rose-500 focus:ring-rose-500'
                      : 'border-[var(--color-border)] focus:ring-[var(--color-primary)]'
                  }`}
                />
                {emailError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{emailError}</span>
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="register-phone"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)]"
                  >
                    Phone Number
                  </label>
                </div>
                <div className="flex rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] overflow-hidden focus-within:ring-2 focus-within:ring-[var(--color-primary)]">
                  <div className="flex items-center gap-1 px-3 bg-[var(--color-border-subtle)]/40 border-r border-[var(--color-border)] text-xs font-semibold text-[var(--color-text)] shrink-0 select-none">
                    <span>+91</span>
                  </div>
                  <input
                    id="register-phone"
                    type="tel"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                      if (phoneError) setPhoneError('');
                    }}
                    placeholder="98765 43210"
                    className="w-full p-3.5 text-sm bg-transparent text-[var(--color-text)] focus:outline-hidden"
                  />
                </div>
                {phoneError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{phoneError}</span>
                  </p>
                )}
              </div>
            </div>

            {/* State and Language */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="register-state"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)] mb-1.5"
                >
                  State / Union Territory <span className="text-rose-500">*</span>
                </label>
                <select
                  id="register-state"
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value);
                    if (stateError) setStateError('');
                  }}
                  className={`w-full p-3.5 text-sm rounded-xl border bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 cursor-pointer ${
                    stateError
                      ? 'border-rose-500 focus:ring-rose-500'
                      : 'border-[var(--color-border)] focus:ring-[var(--color-primary)]'
                  }`}
                  aria-describedby={stateError ? 'state-error' : undefined}
                >
                  <option value="">Select your State / UT</option>
                  {INDIAN_STATES_AND_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {stateError && (
                  <p id="state-error" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{stateError}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="register-language"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)] mb-1.5"
                >
                  {t.preferredLanguage || 'Preferred Language'}
                </label>
                <select
                  id="register-language"
                  value={language}
                  onChange={(e) => {
                    const nextLang = e.target.value as SupportedLanguage;
                    setLanguage(nextLang);
                    setGlobalLanguage(nextLang);
                  }}
                  className="w-full p-3.5 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)] cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Age & Occupation (Optional) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="register-age"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)] mb-1.5"
                >
                  Age (Optional)
                </label>
                <input
                  id="register-age"
                  type="number"
                  min={1}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 32"
                  className="w-full p-3.5 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="register-occupation"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)] mb-1.5"
                >
                  Occupation (Optional)
                </label>
                <select
                  id="register-occupation"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  className="w-full p-3.5 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-primary)] cursor-pointer"
                >
                  <option value="">Select occupation</option>
                  {OCCUPATIONS.map((occ) => (
                    <option key={occ} value={occ}>
                      {occ}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Tiles */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text)]">
                  Citizen Categories <span className="text-rose-500">*</span>
                </span>
                <span className="text-[11px] text-[var(--color-muted)]">Select all that apply</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CITIZEN_CATEGORIES.map((cat) => {
                  const isSelected = categories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleCategory(cat.id)}
                      className={`p-4 rounded-2xl border text-left flex items-start justify-between gap-3 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] ring-1 ring-[var(--color-primary)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-[var(--color-text)] block">
                          {cat.label}
                        </span>
                        <span className="text-xs text-[var(--color-muted)] block mt-0.5 leading-snug">
                          {cat.description}
                        </span>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                          isSelected
                            ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[#FBF8F1]'
                            : 'border-[var(--color-border)] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {categoryError && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{categoryError}</span>
                </p>
              )}
            </div>

            {/* Notification checkboxes */}
            <div className="p-4 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-muted)] block mb-1">
                Notifications Preferences
              </span>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyInApp}
                  onChange={(e) => setNotifyInApp(e.target.checked)}
                  className="w-4 h-4 accent-[var(--color-primary)] rounded"
                />
                <span className="text-xs sm:text-sm font-medium text-[var(--color-text)]">
                  In-app notifications (new schemes in your categories)
                </span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.checked)}
                  className="w-4 h-4 accent-[var(--color-primary)] rounded"
                />
                <span className="text-xs sm:text-sm font-medium text-[var(--color-text)]">
                  Email updates (monthly digest and key deadlines)
                </span>
              </label>
            </div>

            {/* Error Banner */}
            {submitError && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Submit button */}
            <div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 px-6 rounded-xl bg-[var(--color-accent)] hover:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed text-[#1B2A22] font-black text-base shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-[#1B2A22] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Finish and start chatting</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
              <p className="text-center text-xs text-[var(--color-muted)] mt-3">
                You can change these anytime in Profile.
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
