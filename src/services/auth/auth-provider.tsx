import type { Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { isSupabaseConfigured, supabase } from "@/services/supabase/client";
import {
  loadUserData,
  type CloudUserData,
} from "@/services/supabase/user-data";
import {
  defaultAccessSnapshot,
  type AccessSnapshot,
} from "@/features/access/access-control";
import { useAppStore } from "@/state/app-store";

type SignUpInput = {
  username: string;
  email: string;
  password: string;
};

type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  passwordRecovery: boolean;
  session: Session | null;
  user: User | null;
  account: CloudUserData["account"] | null;
  access: AccessSnapshot;
  syncError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<"signed-in" | "confirm-email">;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<CloudUserData["account"] | null>(null);
  const [access, setAccess] = useState<AccessSnapshot>(defaultAccessSnapshot);
  const [syncError, setSyncError] = useState<string | null>(null);
  const activationId = useRef(0);
  const activeUserId = useRef<string | null>(null);

  const activateSession = useCallback(async (nextSession: Session | null) => {
    const requestId = ++activationId.current;

    if (!nextSession) {
      activeUserId.current = null;
      useAppStore.getState().clearUserData();
      setSession(null);
      setAccount(null);
      setAccess(defaultAccessSnapshot);
      setSyncError(null);
      setPasswordRecovery(false);
      setLoading(false);
      return;
    }

    if (
      activeUserId.current === nextSession.user.id &&
      useAppStore.getState().ownerId === nextSession.user.id
    ) {
      setSession(nextSession);
      setLoading(false);
      return;
    }

    setLoading(true);
    setSyncError(null);
    useAppStore.getState().prepareForUser(nextSession.user.id);

    try {
      const userData = await loadUserData(nextSession.user.id);
      if (requestId !== activationId.current) return;
      useAppStore.getState().hydrateUserData(nextSession.user.id, userData);
      setAccount(userData.account);
      setAccess(userData.access);
    } catch (error: unknown) {
      if (requestId !== activationId.current) return;
      setSyncError(
        error instanceof Error
          ? error.message
          : "Your account data could not be loaded.",
      );
    }

    if (requestId !== activationId.current) return;
    activeUserId.current = nextSession.user.id;
    setSession(nextSession);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true);
        void activateSession(nextSession);
        return;
      }
      if (event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        setSession(nextSession);
        return;
      }
      void activateSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, [activateSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
  }, []);

  const signUp = useCallback(
    async ({
      username,
      email,
      password,
    }: SignUpInput): Promise<"signed-in" | "confirm-email"> => {
      if (!supabase) throw new Error("Supabase is not configured.");

      const normalizedUsername = username.trim().toLowerCase();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: Linking.createURL("/"),
          data: {
            username: normalizedUsername,
            display_name: normalizedUsername,
          },
        },
      });

      if (error) throw error;
      return data.session ? "signed-in" : "confirm-email";
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: Linking.createURL("/reset-password") },
    );
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");

    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setPasswordRecovery(false);
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setSyncError(null);
    try {
      const userData = await loadUserData(session.user.id);
      useAppStore.getState().hydrateUserData(session.user.id, userData);
      setAccount(userData.account);
      setAccess(userData.access);
    } catch (error: unknown) {
      setSyncError(
        error instanceof Error
          ? error.message
          : "Your account data could not be refreshed.",
      );
      throw error;
    } finally {
      setLoading(false);
    }
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      loading,
      passwordRecovery,
      session,
      user: session?.user ?? null,
      account,
      access,
      syncError,
      signIn,
      signUp,
      sendPasswordReset,
      updatePassword,
      signOut,
      refreshAccount,
    }),
    [
      access,
      account,
      loading,
      passwordRecovery,
      refreshAccount,
      sendPasswordReset,
      session,
      signIn,
      signOut,
      signUp,
      syncError,
      updatePassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
