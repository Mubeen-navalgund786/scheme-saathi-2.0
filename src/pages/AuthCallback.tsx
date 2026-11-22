import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';

/**
 * AuthCallback handles OAuth redirects (e.g. Google sign-in).
 * It waits for the Supabase session and user profile to initialize,
 * then checks if the user has completed onboarding:
 * - If registered: redirect to /chat
 * - If not registered: redirect to /register
 * - If not authenticated: redirect to /signin
 */
export const AuthCallback: React.FC = () => {
  const { user, isAuthLoading } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthLoading) return;

    if (!user || !user.signedIn) {
      navigate('/signin', { replace: true });
      return;
    }

    if (user.registered) {
      navigate('/chat', { replace: true });
    } else {
      navigate('/register', { replace: true });
    }
  }, [user, isAuthLoading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--color-primary)] border-t-transparent animate-spin" />
        <p className="text-xs font-semibold text-[var(--color-muted)]">Signing you in...</p>
      </div>
    </div>
  );
};

