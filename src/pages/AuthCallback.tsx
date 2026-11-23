import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { signOut as sessionSignOut } from '../lib/session';
import { CheckSquare } from 'lucide-react';

/**
 * AuthCallback handles OAuth redirects (e.g. Google sign-in) and Email confirmation redirects.
 *
 * Security & Navigation Rules:
 * 1. Google OAuth is strictly for EXISTING Scheme Saathi users only.
 * 2. If a Google account has never registered with Scheme Saathi (no matching profile):
 *    - The session is terminated immediately.
 *    - No profile is created.
 *    - The user is redirected to /signin with:
 *      "No existing Scheme Saathi account found. Please create your Scheme Saathi account using your email address and password first."
 * 3. If an existing account matches by user ID or verified email:
 *    - The profile is linked and preserved without duplicating or modifying existing records.
 *    - If is_registered === true: navigate to /chat.
 *    - If is_registered === false: block chat entry, navigate to /register with an informative notice.
 */
export const AuthCallback: React.FC = () => {
  const { fetchProfileForUser, showToast, setUser } = useApp();
  const navigate = useNavigate();
  const [statusMessage, setStatusMessage] = useState('Verifying credentials...');
  const [isError, setIsError] = useState(false);
  const exchangeAttempted = useRef(false);

  useEffect(() => {
    let isMounted = true;

    const handleCallback = async () => {
      if (!isSupabaseConfigured()) {
        if (isMounted) navigate('/signin', { replace: true });
        return;
      }

      // 1. Check for error parameters in search or hash
      const searchParams = new URLSearchParams(window.location.search);
      let errorParam = searchParams.get('error') || searchParams.get('error_code');
      let errorDesc = searchParams.get('error_description');

      if (!errorParam && window.location.hash.includes('error=')) {
        const hashQuery = window.location.hash.includes('?')
          ? window.location.hash.substring(window.location.hash.indexOf('?') + 1)
          : window.location.hash.substring(1);
        const hashParams = new URLSearchParams(hashQuery);
        errorParam = hashParams.get('error') || hashParams.get('error_code');
        errorDesc = hashParams.get('error_description');
      }

      if (errorParam) {
        if (!isMounted) return;
        setIsError(true);
        const message = errorDesc || 'Sign in was cancelled or failed. Please try again.';
        setStatusMessage(message);
        showToast(message, 'error');
        setTimeout(() => {
          if (isMounted) navigate('/signin', { replace: true });
        }, 2000);
        return;
      }

      // 2. Extract authorization code and optional flow_id from search or hash
      let code = searchParams.get('code');
      let flowId = searchParams.get('flow_id') || searchParams.get('sb_flow_id');

      if (!code && window.location.hash.includes('code=')) {
        const hashQuery = window.location.hash.includes('?')
          ? window.location.hash.substring(window.location.hash.indexOf('?') + 1)
          : window.location.hash.substring(1);
        const hashParams = new URLSearchParams(hashQuery);
        code = hashParams.get('code');
        if (!flowId) {
          flowId = hashParams.get('flow_id') || hashParams.get('sb_flow_id');
        }
      }

      try {
        // 3. Check if session already exists
        // (Supabase client's detectSessionInUrl automatically runs _initialize() on page load;
        // getSession() awaits initializePromise, so it waits for any in-flight auto-exchange).
        let activeSession: any = null;
        try {
          const { data: initialSessionData } = await supabase.auth.getSession();
          activeSession = initialSessionData?.session;
        } catch (sessErr) {
          console.warn('Initial session check:', sessErr);
        }

        // 4. If code is present and no session yet, exchange code exactly once
        if (!activeSession && code && !exchangeAttempted.current) {
          exchangeAttempted.current = true;
          setStatusMessage('Exchanging authorization code...');
          const { data: exchangeData, error: exchangeError } = await supabase.auth.exchangeCodeForSession(
            code,
            flowId ? { flowId } : undefined
          );

          if (exchangeError) {
            console.warn('Exchange code result:', exchangeError.message);
            // In case auto-detection exchanged it concurrently, wait briefly and check getSession
            await new Promise((res) => setTimeout(res, 300));
            const { data: retryData } = await supabase.auth.getSession();
            activeSession = retryData?.session;
          } else {
            activeSession = exchangeData?.session;
          }
        }

        // 5. If still no active session, poll getSession briefly to allow async state hydration to complete
        if (!activeSession) {
          for (let attempt = 0; attempt < 3; attempt++) {
            await new Promise((res) => setTimeout(res, 300));
            const { data: retryCheck } = await supabase.auth.getSession();
            if (retryCheck?.session) {
              activeSession = retryCheck.session;
              break;
            }
          }
        }

        if (!activeSession?.user) {
          if (!isMounted) return;
          setIsError(true);
          setStatusMessage('No active session found. Redirecting to sign in...');
          setTimeout(() => {
            if (isMounted) navigate('/signin', { replace: true });
          }, 1500);
          return;
        }

        // Clean auth query parameters from browser URL without reloading
        if (window.history.replaceState) {
          window.history.replaceState(null, '', window.location.pathname + '#/auth/callback');
        }

        // 6. VERIFY EXISTING SCHEME SAATHI ACCOUNT
        setStatusMessage('Verifying Scheme Saathi account...');
        const userEmail = activeSession.user.email?.toLowerCase().trim();

        // Check if a Scheme Saathi profile exists for this user ID
        const { data: profileById } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', activeSession.user.id)
          .maybeSingle();

        let existingProfile = profileById;

        // If not found by ID, check if an existing profile exists with this verified email (Account Linking)
        if (!existingProfile && userEmail) {
          const { data: profileByEmail } = await supabase
            .from('profiles')
            .select('*')
            .eq('email', userEmail)
            .maybeSingle();

          if (profileByEmail) {
            existingProfile = profileByEmail;
          }
        }

        // =====================================================================
        // SECURITY REQUIREMENT: REJECT NEW GOOGLE USERS
        // =====================================================================
        if (!existingProfile) {
          // The Google identity does NOT belong to an existing Scheme Saathi account.
          // Immediately terminate the session and clear all authentication tokens.
          await supabase.auth.signOut();
          sessionSignOut();
          if (typeof setUser === 'function') {
            setUser(null);
          }

          if (!isMounted) return;
          setIsError(true);
          const rejectionMsg = 'No existing Scheme Saathi account found. Please create your Scheme Saathi account using your email address and password first.';
          setStatusMessage(rejectionMsg);
          showToast(rejectionMsg, 'error');

          setTimeout(() => {
            if (isMounted) {
              navigate(`/signin?oauth_error=${encodeURIComponent(rejectionMsg)}`, { replace: true });
            }
          }, 1800);
          return;
        }

        // 7. Sync profile into AppContext state using existing profile ID
        if (typeof fetchProfileForUser === 'function') {
          await fetchProfileForUser(
            existingProfile.id,
            activeSession.user.email,
            activeSession.user.phone,
            activeSession.user.user_metadata
          );
        }

        if (!isMounted) return;

        // =====================================================================
        // ROUTING FOR EXISTING GOOGLE USER
        // =====================================================================
        // If is_registered is true: directly enter chat.
        // If is_registered is false: do not enter chat, navigate to onboarding with explanation.
        if (existingProfile.is_registered) {
          showToast('Welcome back!', 'success');
          navigate('/chat', { replace: true });
        } else {
          const incompleteMsg = 'Registration must be completed before accessing chat. Please complete your citizen profile details.';
          showToast(incompleteMsg, 'info');
          navigate('/register', { replace: true });
        }
      } catch (err: any) {
        console.error('AuthCallback execution error:', err);
        if (!isMounted) return;
        setIsError(true);
        const errMsg = err?.message || 'Could not complete sign in. Please try again.';
        setStatusMessage(errMsg);
        showToast(errMsg, 'error');
        setTimeout(() => {
          if (isMounted) navigate('/signin', { replace: true });
        }, 2000);
      }
    };

    handleCallback();

    return () => {
      isMounted = false;
    };
  }, [navigate, fetchProfileForUser, showToast, setUser]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
      <div className="flex flex-col items-center gap-4 p-6 max-w-sm text-center">
        <div className="w-10 h-10 rounded-xl bg-[#1F6B4A] flex items-center justify-center text-[#FBF8F1] shadow-xs">
          <CheckSquare className="w-6 h-6 text-[#FBF8F1]" />
        </div>
        {!isError && (
          <div className="w-8 h-8 rounded-full border-2 border-[var(--color-primary)] border-t-transparent animate-spin" />
        )}
        <p className={`text-xs font-semibold ${isError ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--color-muted)]'}`}>
          {statusMessage}
        </p>
      </div>
    </div>
  );
};
