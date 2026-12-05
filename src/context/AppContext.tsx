import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { 
  UserProfile, 
  ChatSession, 
  ChatMessage, 
  AppNotification, 
  NotificationSettings, 
  SupportedLanguage,
  Scheme,
  CitizenService,
  FeedbackData
} from '../types';
import { Storage } from '../lib/storage';
import { 
  getUser, 
  saveUser, 
  signOut as sessionSignOut, 
  clearUserAccount, 
  UserSession 
} from '../lib/session';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { TRANSLATIONS, TranslationStrings } from '../lib/translations';
import { fetchPublishedSchemes } from '../lib/schemes';
import { MOCK_SCHEMES } from '../data/schemes';
import { fetchPublishedCitizenServices, FALLBACK_CITIZEN_SERVICES } from '../lib/citizenServices';

interface ToastState {
  message: string;
  type?: 'success' | 'info' | 'error';
}

export interface RegisterData {
  name: string;
  state: string;
  language: SupportedLanguage;
  categories: string[];
  notifyInApp: boolean;
  notifyEmail: boolean;
  email?: string;
  phone?: string;
  age?: number;
  occupation?: string;
}

interface AppContextType {
  user: UserSession | null;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  isRegistered: boolean;
  isAuthLoading: boolean;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: TranslationStrings;
  theme: 'light' | 'dark' | 'system';
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  toggleTheme: () => void;
  setUser: (user: UserSession | null) => void;
  
  // Auth & Profile
  signInWithGoogle: () => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string; session?: any; registered?: boolean; isEmailUnconfirmed?: boolean }>;
  signUpWithEmail: (email: string, password: string, fullName?: string) => Promise<{ error?: string; session?: any; needsEmailConfirmation?: boolean; message?: string }>;
  resendConfirmationEmail: (email: string) => Promise<{ error?: string; success?: boolean }>;
  fetchProfileForUser: (userId: string, userEmail?: string, userPhone?: string, userMetadata?: any) => Promise<UserSession | null>;
  resetPassword: (email: string) => Promise<{ error?: string; message?: string }>;
  updateUserPassword: (newPassword: string) => Promise<{ error?: string; success?: boolean }>;
  signInAsAsha: (emailOverride?: string) => UserSession;
  registerUser: (data: RegisterData) => Promise<UserSession>;
  updateProfile: (updates: Partial<UserSession>) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;

  // Schemes Database State
  schemes: Scheme[];
  isSchemesLoading: boolean;
  schemesSource: 'supabase' | 'fallback';
  schemesError: string | null;
  refreshSchemes: () => Promise<void>;

  // Citizen Services Database State
  citizenServices: CitizenService[];
  isCitizenServicesLoading: boolean;
  citizenServicesSource: 'supabase' | 'fallback';
  citizenServicesError: string | null;
  refreshCitizenServices: () => Promise<void>;

  // Saved Schemes
  savedSchemeIds: string[];
  toggleSaveScheme: (schemeId: string) => boolean;
  isSchemeSaved: (schemeId: string) => boolean;

  // Notifications
  notifications: AppNotification[];
  unreadNotificationCount: number;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  notificationSettings: NotificationSettings;
  updateNotificationSettings: (settings: NotificationSettings) => void;

  // Chats
  chats: ChatSession[];
  currentChatId: string | null;
  setCurrentChatId: (id: string | null) => void;
  createNewChat: () => string;
  updateChatTitle: (chatId: string, newTitle: string) => void;
  deleteChat: (chatId: string) => void;
  deleteAllChats: () => void;
  appendMessage: (chatId: string, message: ChatMessage) => void;
  updateFeedback: (chatId: string, messageId: string, feedback: FeedbackData) => void;

  // Toast
  toast: ToastState | null;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  // Theme state
  const [theme, setThemeState] = useState<'light' | 'dark' | 'system'>(() => Storage.getTheme());
  const [systemIsDark, setSystemIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  // Track system dark mode change
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' = theme === 'system' ? (systemIsDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    Storage.setTheme(theme);
  }, [theme, resolvedTheme]);

  const setTheme = (t: 'light' | 'dark' | 'system') => {
    setThemeState(t);
  };

  const toggleTheme = () => {
    setThemeState((prev) => {
      const current = prev === 'system' ? (systemIsDark ? 'dark' : 'light') : prev;
      return current === 'dark' ? 'light' : 'dark';
    });
  };

  // User state from session.ts
  const [user, setUser] = useState<UserSession | null>(() => getUser());
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const saved = Storage.getLanguage();
    return saved;
  });

  // Manage text direction (RTL for Urdu, LTR for others) and lang attribute
  useEffect(() => {
    const root = document.documentElement;
    if (language === 'Urdu') {
      root.dir = 'rtl';
      root.lang = 'ur';
    } else {
      root.dir = 'ltr';
      root.lang = language === 'Hindi' ? 'hi' : language === 'Kannada' ? 'kn' : language === 'Marathi' ? 'mr' : language === 'Tamil' ? 'ta' : 'en';
    }
  }, [language]);

  const fetchProfileForUser = useCallback(async (userId: string, userEmail?: string, userPhone?: string, userMetadata?: any): Promise<UserSession | null> => {
    if (!isSupabaseConfigured()) {
      return getUser();
    }
    try {
      let { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching user profile from Supabase:', error);
      }

      // Check if an existing profile exists with this verified email (for secure Google account linking)
      if (!profile && userEmail) {
        const { data: profileByEmail } = await supabase
          .from('profiles')
          .select('*')
          .eq('email', userEmail.toLowerCase().trim())
          .maybeSingle();

        if (profileByEmail) {
          profile = profileByEmail;
        }
      }

      const metaName = userMetadata?.full_name || userMetadata?.name;

      if (profile) {
        const resolvedName = (profile.full_name && profile.full_name !== 'Citizen')
          ? profile.full_name
          : (metaName || profile.full_name || 'Citizen');

        const userSession: UserSession = {
          id: profile.id,
          signedIn: true,
          registered: Boolean(profile.is_registered),
          name: resolvedName,
          email: profile.email || userEmail,
          phone: profile.phone || userPhone,
          state: profile.state || 'Uttar Pradesh',
          language: (profile.language as SupportedLanguage) || 'English',
          categories: profile.categories || [],
          notifyInApp: profile.notify_in_app ?? true,
          notifyEmail: profile.notify_email ?? true,
          age: profile.age,
          occupation: profile.occupation,
          incomeRange: profile.income_range,
          ownsLand: profile.owns_land,
        };
        saveUser(userSession);
        return userSession;
      } else {
        // No existing Scheme Saathi profile found for this identity
        return null;
      }
    } catch (err) {
      console.error('Unexpected error fetching profile:', err);
      return null;
    }
  }, []);

  // Listen to Supabase Auth state changes
  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      if (!isSupabaseConfigured()) {
        setUser(getUser());
        setIsAuthLoading(false);
        return;
      }

      // Check if an auth code / token is currently being processed in the URL
      const hasAuthParamsInUrl = 
        window.location.search.includes('code=') || 
        window.location.hash.includes('code=') || 
        window.location.hash.includes('access_token=');

      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.error('Error getting Supabase session:', error);
        }
        if (session?.user && isMounted) {
          const userSession = await fetchProfileForUser(
            session.user.id, 
            session.user.email, 
            session.user.phone, 
            session.user.user_metadata
          );
          if (isMounted) {
            setUser(userSession);
            if (userSession?.language) {
              setLanguageState(userSession.language);
              Storage.setLanguage(userSession.language);
            }
          }
        } else if (isMounted) {
          // If auth params are in the URL, don't clear the session prematurely:
          // allow AuthCallback or onAuthStateChange to exchange the code and establish the session.
          if (!hasAuthParamsInUrl) {
            setUser(null);
          }
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
      } finally {
        if (isMounted) {
          // If auth params are present, keep isAuthLoading true until AuthCallback / onAuthStateChange finishes
          if (!hasAuthParamsInUrl) {
            setIsAuthLoading(false);
          } else {
            // Safety timeout: ensure loading spinner never hangs indefinitely if auth redirect stalls
            setTimeout(() => {
              if (isMounted) setIsAuthLoading(false);
            }, 4000);
          }
        }
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        if (session?.user) {
          const userSession = await fetchProfileForUser(
            session.user.id, 
            session.user.email, 
            session.user.phone, 
            session.user.user_metadata
          );
          if (isMounted) {
            setUser(userSession);
            if (userSession?.language) {
              setLanguageState(userSession.language);
              Storage.setLanguage(userSession.language);
            }
          }
        }
      } else if (event === 'SIGNED_OUT') {
        if (isMounted) {
          sessionSignOut();
          setUser(null);
        }
      }
      setIsAuthLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfileForUser]);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setLanguageState(lang);
    Storage.setLanguage(lang);
    const current = getUser();
    if (current) {
      const updated: UserSession = { ...current, language: lang };
      saveUser(updated);
      setUser(updated);
    }
  }, []);

  const t = TRANSLATIONS[language] || TRANSLATIONS.English;

  // Schemes Database Integration
  const [schemes, setSchemes] = useState<Scheme[]>(() => MOCK_SCHEMES);
  const [isSchemesLoading, setIsSchemesLoading] = useState<boolean>(true);
  const [schemesSource, setSchemesSource] = useState<'supabase' | 'fallback'>('fallback');
  const [schemesError, setSchemesError] = useState<string | null>(null);

  const refreshSchemes = useCallback(async () => {
    setIsSchemesLoading(true);
    try {
      const result = await fetchPublishedSchemes();
      if (result.schemes && result.schemes.length > 0) {
        setSchemes(result.schemes);
        setSchemesSource('supabase');
        setSchemesError(null);
      } else {
        setSchemes(MOCK_SCHEMES);
        setSchemesSource('fallback');
        setSchemesError(result.error);
      }
    } catch (err: any) {
      console.warn('[AppContext] Failed to refresh schemes from database, using fallback:', err);
      setSchemes(MOCK_SCHEMES);
      setSchemesSource('fallback');
      setSchemesError(err?.message || 'Failed to load schemes from Supabase');
    } finally {
      setIsSchemesLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSchemes();
  }, [refreshSchemes]);

  // Citizen Services Database Integration
  const [citizenServices, setCitizenServices] = useState<CitizenService[]>(() => FALLBACK_CITIZEN_SERVICES);
  const [isCitizenServicesLoading, setIsCitizenServicesLoading] = useState<boolean>(true);
  const [citizenServicesSource, setCitizenServicesSource] = useState<'supabase' | 'fallback'>('fallback');
  const [citizenServicesError, setCitizenServicesError] = useState<string | null>(null);

  const refreshCitizenServices = useCallback(async () => {
    setIsCitizenServicesLoading(true);
    try {
      const result = await fetchPublishedCitizenServices();
      if (result.services && result.services.length > 0) {
        setCitizenServices(result.services);
        setCitizenServicesSource('supabase');
        setCitizenServicesError(null);
      } else {
        setCitizenServices(FALLBACK_CITIZEN_SERVICES);
        setCitizenServicesSource('fallback');
        setCitizenServicesError(result.error);
      }
    } catch (err: any) {
      console.warn('[AppContext] Failed to refresh citizen services from database, using fallback:', err);
      setCitizenServices(FALLBACK_CITIZEN_SERVICES);
      setCitizenServicesSource('fallback');
      setCitizenServicesError(err?.message || 'Failed to load citizen services from Supabase');
    } finally {
      setIsCitizenServicesLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCitizenServices();
  }, [refreshCitizenServices]);

  // Saved Schemes
  const [savedSchemeIds, setSavedSchemeIds] = useState<string[]>(() => Storage.getSavedSchemes());

  const toggleSaveScheme = useCallback((schemeId: string): boolean => {
    let nowSaved = false;
    setSavedSchemeIds((prev) => {
      let next: string[];
      if (prev.includes(schemeId)) {
        next = prev.filter((id) => id !== schemeId);
        nowSaved = false;
      } else {
        next = [...prev, schemeId];
        nowSaved = true;
      }
      Storage.setSavedSchemes(next);
      return next;
    });
    return nowSaved;
  }, []);

  const isSchemeSaved = useCallback((schemeId: string) => {
    return savedSchemeIds.includes(schemeId);
  }, [savedSchemeIds]);

  // Notifications
  const [notifications, setNotifications] = useState<AppNotification[]>(() => Storage.getNotifications());
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() => Storage.getNotificationSettings());

  const seedNotifications = useCallback((userCategories: string[]) => {
    const current = Storage.getNotifications();
    if (current.length > 0) return; // already seeded

    const seeded: AppNotification[] = [];
    const now = Date.now();

    if (userCategories.includes('Farmer')) {
      seeded.push({
        id: 'notif-farmer-1',
        category: 'Farmer',
        title: 'PM-KISAN: Scheme records updated',
        message: 'The 18th instalment verification and e-KYC deadline details have been officially updated.',
        timestamp: now - 1000 * 60 * 60 * 2, // 2 hours ago
        read: false,
        schemeId: 'pm-kisan',
      });
    }

    if (userCategories.includes('Student')) {
      seeded.push({
        id: 'notif-student-1',
        category: 'Student',
        title: 'National Scholarship window open',
        message: 'Central and state post-matric scholarship applications are actively being accepted.',
        timestamp: now - 1000 * 60 * 60 * 5,
        read: false,
        schemeId: 'national-scholarship',
      });
    }

    if (userCategories.includes('Small business owner') || userCategories.includes('Woman')) {
      seeded.push({
        id: 'notif-mudra-1',
        category: 'Business',
        title: 'PM Mudra Yojana collateral-free limits',
        message: 'Tarun and Kishor business credit allocations updated for the current fiscal cycle.',
        timestamp: now - 1000 * 60 * 60 * 18,
        read: false,
        schemeId: 'pm-mudra',
      });
    }

    if (userCategories.includes('Senior citizen')) {
      seeded.push({
        id: 'notif-senior-1',
        category: 'Senior citizen',
        title: 'Atal Pension Yojana contribution slabs',
        message: 'Auto-debit dates and pension slab guidelines confirmed for subscriber accounts.',
        timestamp: now - 1000 * 60 * 60 * 24,
        read: false,
        schemeId: 'atal-pension',
      });
    }

    // If still less than 3, add health or housing notification
    if (seeded.length < 3) {
      seeded.push({
        id: 'notif-health-1',
        category: 'Health',
        title: 'Ayushman Bharat card renewal guidance',
        message: 'Check your family ration card seeding status for ₹5 Lakh cashless hospitalisation.',
        timestamp: now - 1000 * 60 * 60 * 36,
        read: false,
        schemeId: 'ayushman-bharat',
      });
    }

    if (seeded.length < 3) {
      seeded.push({
        id: 'notif-housing-1',
        category: 'Housing',
        title: 'PM Awas Yojana beneficiary lists',
        message: 'Updated rural and urban Gram Panchayat priority lists released.',
        timestamp: now - 1000 * 60 * 60 * 48,
        read: false,
        schemeId: 'pm-awas',
      });
    }

    // Keep top 3
    const finalSeeded = seeded.slice(0, 3);
    setNotifications(finalSeeded);
    Storage.setNotifications(finalSeeded);
  }, []);

  const unreadNotificationCount = notifications.filter((n) => !n.read).length;

  const markNotificationAsRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      Storage.setNotifications(updated);
      return updated;
    });
  }, []);

  const markAllNotificationsAsRead = useCallback(() => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      Storage.setNotifications(updated);
      return updated;
    });
  }, []);

  const updateNotificationSettings = useCallback((settings: NotificationSettings) => {
    setNotificationSettings(settings);
    Storage.setNotificationSettings(settings);
  }, []);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3000);
  }, []);

  // Chats
  const [chats, setChats] = useState<ChatSession[]>(() => Storage.getChats());
  const [currentChatId, setCurrentChatId] = useState<string | null>(() => {
    const list = Storage.getChats();
    return list.length > 0 ? list[0].id : null;
  });

  const createNewChat = useCallback((): string => {
    const newId = 'chat-' + Date.now();
    const newChat: ChatSession = {
      id: newId,
      title: 'New chat',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    setChats((prev) => {
      const updated = [newChat, ...prev];
      Storage.setChats(updated);
      return updated;
    });
    setCurrentChatId(newId);
    return newId;
  }, []);

  const updateChatTitle = useCallback((chatId: string, newTitle: string) => {
    setChats((prev) => {
      const updated = prev.map((c) => (c.id === chatId ? { ...c, title: newTitle.trim() || 'Untitled' } : c));
      Storage.setChats(updated);
      return updated;
    });
  }, []);

  const deleteChat = useCallback((chatId: string) => {
    setChats((prev) => {
      const updated = prev.filter((c) => c.id !== chatId);
      Storage.setChats(updated);
      return updated;
    });
    setCurrentChatId((prev) => (prev === chatId ? null : prev));
    showToast('Chat deleted', 'info');
  }, [showToast]);

  const deleteAllChats = useCallback(() => {
    setChats([]);
    setCurrentChatId(null);
    Storage.setChats([]);
    showToast('All chats deleted', 'info');
  }, [showToast]);

  const appendMessage = useCallback((chatId: string, message: ChatMessage) => {
    setChats((prev) => {
      const existing = prev.find((c) => c.id === chatId);
      let updated: ChatSession[];

      if (existing) {
        // Update title from first message if it's the first user message and title is "New conversation"
        let title = existing.title;
        if (existing.messages.length === 0 && message.role === 'user') {
          title = message.text.slice(0, 40).trim();
        }

        updated = prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                title,
                updatedAt: Date.now(),
                messages: [...c.messages, message],
              }
            : c
        );
      } else {
        // Create new chat
        const title = message.role === 'user' ? message.text.slice(0, 40).trim() : 'New conversation';
        const newChat: ChatSession = {
          id: chatId,
          title: title || 'New conversation',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [message],
        };
        updated = [newChat, ...prev];
      }

      Storage.setChats(updated);
      return updated;
    });
  }, []);

  const updateFeedback = useCallback((chatId: string, messageId: string, feedback: FeedbackData) => {
    const feedbackWithId: FeedbackData = { ...feedback, messageId };
    setChats((prev) => {
      const updated = prev.map((c) => {
        if (c.id !== chatId) return c;
        return {
          ...c,
          messages: c.messages.map((m) =>
            m.id === messageId
              ? { ...m, feedback: feedbackWithId, feedbackSubmitted: true }
              : m
          ),
        };
      });
      Storage.setChats(updated);
      return updated;
    });
    Storage.saveFeedback(feedbackWithId);
  }, []);

  // Auth actions
  const signInAsAsha = useCallback((emailOverride?: string): UserSession => {
    const existing = getUser();
    let updated: UserSession;
    if (existing) {
      updated = {
        ...existing,
        signedIn: true,
        email: emailOverride || existing.email || 'asha.verma@example.in',
      };
    } else {
      updated = {
        signedIn: true,
        registered: false,
        name: 'Asha Verma',
        state: 'Uttar Pradesh',
        language: 'English',
        categories: ['Farmer'],
        notifyInApp: true,
        notifyEmail: true,
        email: emailOverride || 'asha.verma@example.in',
      };
    }
    saveUser(updated);
    setUser(updated);
    if (updated.registered) {
      seedNotifications(updated.categories);
    }
    return updated;
  }, [seedNotifications]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured()) {
      return { error: 'Supabase is not configured. Please check your environment variables.' };
    }

    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('email not confirmed') || (error as any).code === 'email_not_confirmed') {
        return { 
          error: 'Your email address has not been confirmed yet. Please check your email inbox (and spam folder) for the verification link.',
          isEmailUnconfirmed: true 
        };
      }
      if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
        return { error: 'Invalid email or password. Please verify your credentials and try again.' };
      }
      return { error: error.message };
    }

    if (data.user) {
      const userSession = await fetchProfileForUser(
        data.user.id, 
        data.user.email, 
        data.user.phone, 
        data.user.user_metadata
      );
      setUser(userSession);
      if (userSession?.registered) {
        seedNotifications(userSession.categories);
      }
      return { session: data.session, registered: userSession?.registered ?? false };
    }

    return { session: data.session };
  }, [fetchProfileForUser, seedNotifications]);

  const signUpWithEmail = useCallback(async (email: string, password: string, fullName?: string) => {
    if (!isSupabaseConfigured()) {
      return { error: 'Supabase is not configured. Please check your environment variables.' };
    }

    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: fullName?.trim() || 'Citizen',
        },
      },
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('user already registered') || msg.includes('already exists') || msg.includes('unique constraint')) {
        return { error: 'An account with this email address already exists. Please sign in instead.' };
      }
      return { error: error.message };
    }

    // Check if account already existed (Supabase returns fake user with empty identities when email confirmation is enabled to prevent enumeration)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        error: 'An account with this email address already exists. Please sign in instead.',
      };
    }

    if (data.user && data.session) {
      // Immediately create the initial profile in public.profiles with is_registered = false
      try {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          email: cleanEmail,
          full_name: fullName?.trim() || 'Citizen',
          is_registered: false,
          state: 'Uttar Pradesh',
          language: 'English',
          categories: [],
          notify_in_app: true,
          notify_email: true,
          updated_at: new Date().toISOString(),
        });
      } catch (profileErr) {
        console.error('Initial profile creation error in Supabase:', profileErr);
      }

      const userSession = await fetchProfileForUser(
        data.user.id, 
        data.user.email, 
        data.user.phone, 
        { full_name: fullName?.trim() }
      );
      setUser(userSession);
      return { session: data.session, needsEmailConfirmation: false, registered: false };
    }

    if (data.user && !data.session) {
      return {
        needsEmailConfirmation: true,
        message: 'Account created! Please disable "Confirm email" in your Supabase Dashboard (Authentication > Providers > Email) for immediate sign-in.',
      };
    }

    return { session: data.session };
  }, [fetchProfileForUser]);

  const resendConfirmationEmail = useCallback(async (email: string) => {
    if (!isSupabaseConfigured()) {
      return { error: 'Supabase is not configured.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });
    if (error) {
      return { error: error.message };
    }
    return { success: true };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      return { error: 'Supabase is not configured. Please check your environment variables.' };
    }
    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        queryParams: {
          prompt: 'select_account',
          access_type: 'offline',
        },
      },
    });
    if (error) {
      return { error: error.message };
    }
    return {};
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!isSupabaseConfigured()) {
      return { message: 'If an account exists, a reset link has been sent.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/#/signin?mode=reset`,
    });
    if (error) {
      return { error: error.message };
    }
    return { message: 'If an account exists, a password reset link has been sent to your email.' };
  }, []);

  const updateUserPassword = useCallback(async (newPassword: string) => {
    if (!isSupabaseConfigured()) {
      return { error: 'Supabase is not configured. Please check your environment variables.' };
    }
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      return { error: error.message };
    }
    return { success: true };
  }, []);

  const registerUser = useCallback(async (data: RegisterData): Promise<UserSession> => {
    const current = user || getUser();
    let activeUserId = current?.id;
    if (!activeUserId && isSupabaseConfigured()) {
      const { data: sessionData } = await supabase.auth.getSession();
      activeUserId = sessionData?.session?.user?.id;
    }

    const registered: UserSession = {
      ...(current || {}),
      id: activeUserId,
      name: data.name.trim(),
      email: data.email || current?.email,
      phone: data.phone || current?.phone,
      state: data.state.trim(),
      language: data.language,
      categories: data.categories,
      notifyInApp: data.notifyInApp,
      notifyEmail: data.notifyEmail,
      age: data.age,
      occupation: data.occupation,
      signedIn: true,
      registered: true,
    };

    // 1. Update public.profiles in Supabase
    if (isSupabaseConfigured() && activeUserId) {
      const dbPayload: Record<string, any> = {
        id: activeUserId,
        full_name: data.name.trim(),
        email: data.email || current?.email || null,
        phone: data.phone || current?.phone || null,
        state: data.state.trim(),
        language: data.language,
        categories: data.categories,
        notify_in_app: data.notifyInApp,
        notify_email: data.notifyEmail,
        is_registered: true,
        updated_at: new Date().toISOString(),
      };
      if (data.age !== undefined && !isNaN(data.age)) {
        dbPayload.age = data.age;
      }
      if (data.occupation) {
        dbPayload.occupation = data.occupation;
      }

      const { error } = await supabase.from('profiles').upsert(dbPayload);
      if (error) {
        console.error('Failed to update profile in Supabase:', error);
        throw new Error(error.message || 'Failed to save profile in database.');
      }
    }

    // 2. Save local session and update context
    saveUser(registered);
    setUser(registered);
    setLanguageState(data.language);
    Storage.setLanguage(data.language);
    seedNotifications(data.categories);

    // Initialize first empty chat if none exists
    const existingChats = Storage.getChats();
    if (existingChats.length === 0) {
      const newChatId = 'chat-' + Date.now();
      const emptyChat: ChatSession = {
        id: newChatId,
        title: 'New chat',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
      };
      setChats([emptyChat]);
      Storage.setChats([emptyChat]);
      setCurrentChatId(newChatId);
    }

    showToast('Profile created successfully!', 'success');
    return registered;
  }, [user, seedNotifications, showToast]);

  const updateProfile = useCallback(async (updates: Partial<UserSession>) => {
    setUser((prev) => {
      const current = prev || getUser();
      if (!current) return null;
      const updated: UserSession = { ...current, ...updates };
      saveUser(updated);
      if (updates.language) {
        setLanguageState(updates.language);
        Storage.setLanguage(updates.language);
      }
      return updated;
    });

    if (isSupabaseConfigured() && user?.id) {
      try {
        const dbPayload: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (updates.name !== undefined) dbPayload.full_name = updates.name;
        if (updates.email !== undefined) dbPayload.email = updates.email;
        if (updates.phone !== undefined) dbPayload.phone = updates.phone;
        if (updates.state !== undefined) dbPayload.state = updates.state;
        if (updates.language !== undefined) dbPayload.language = updates.language;
        if (updates.categories !== undefined) dbPayload.categories = updates.categories;
        if (updates.notifyInApp !== undefined) dbPayload.notify_in_app = updates.notifyInApp;
        if (updates.notifyEmail !== undefined) dbPayload.notify_email = updates.notifyEmail;
        if (updates.age !== undefined) dbPayload.age = updates.age;
        if (updates.occupation !== undefined) dbPayload.occupation = updates.occupation;
        if (updates.incomeRange !== undefined) dbPayload.income_range = updates.incomeRange;
        if (updates.ownsLand !== undefined) dbPayload.owns_land = updates.ownsLand;

        const { error } = await supabase.from('profiles').update(dbPayload).eq('id', user.id);
        if (error) {
          console.error('Error updating profile in Supabase:', error);
        }
      } catch (err) {
        console.error('Exception updating profile in Supabase:', err);
      }
    }

    showToast('Profile updated successfully', 'success');
  }, [user, showToast]);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error('Error signing out from Supabase:', err);
      }
    }
    sessionSignOut();
    setUser(null);
    showToast('Signed out', 'info');
  }, [showToast]);

  const deleteAccount = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error('Error signing out during account clear:', err);
      }
    }
    clearUserAccount();
    Storage.clearAll();
    setUser(null);
    setChats([]);
    setSavedSchemeIds([]);
    setNotifications([]);
    setCurrentChatId(null);
    setThemeState('system');
    setLanguageState('English');
    showToast('Account and all local data cleared', 'info');
  }, [showToast]);

  const isAuthenticated = Boolean(user && user.signedIn);
  const isOnboarded = Boolean(user && user.registered);
  const isRegistered = Boolean(user && user.registered);

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated,
        isOnboarded,
        isRegistered,
        isAuthLoading,
        language,
        setLanguage,
        t,
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
        setUser,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendConfirmationEmail,
        fetchProfileForUser,
        resetPassword,
        updateUserPassword,
        signInAsAsha,
        registerUser,
        updateProfile,
        signOut,
        deleteAccount,
        schemes,
        isSchemesLoading,
        schemesSource,
        schemesError,
        refreshSchemes,
        citizenServices,
        isCitizenServicesLoading,
        citizenServicesSource,
        citizenServicesError,
        refreshCitizenServices,
        savedSchemeIds,
        toggleSaveScheme,
        isSchemeSaved,
        notifications,
        unreadNotificationCount,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        notificationSettings,
        updateNotificationSettings,
        chats,
        currentChatId,
        setCurrentChatId,
        createNewChat,
        updateChatTitle,
        deleteChat,
        deleteAllChats,
        appendMessage,
        updateFeedback,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
