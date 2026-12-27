import { Session, User } from "@supabase/supabase-js";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { supabase } from "../lib/supabase";
import { registerForPushNotificationsAsync } from "../services/notificationService";

type UserRole = "admin" | "user" | null;

interface AuthContextData {
  user: User | null;
  session: Session | null;
  role: UserRole;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUserRole = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (error) throw error;

      if (data?.role === "admin" || data?.role === "user") {
        setRole(data.role);
      } else {
        setRole(null);
      }
    } catch (error) {
      console.error("Gagal mengambil role pengguna:", error);
      setRole(null);
    }
  };

  useEffect(() => {
    let mounted = true;

    const registerToken = async (userId: string) => {
      try {
        await registerForPushNotificationsAsync(userId);
        console.log("Registrasi Push Token otomatis berhasil.");
      } catch (error) {
        console.error("Registrasi Push Token gagal:", error);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mounted) return;

      setSession(newSession);
      setUser(newSession?.user ?? null);
      setRole(null);
      setIsLoading(true);

      if (newSession?.user?.id) {
        const userId = newSession.user.id;

        setTimeout(async () => {
          if (!mounted) return;

          try {
            await loadUserRole(userId);
            await registerToken(userId);
          } finally {
            if (mounted) {
              setIsLoading(false);
            }
          }
        }, 0);
      } else {
        setIsLoading(false);
      }
    });

    const restoreSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (mounted) {
          setSession(data.session);
          setUser(data.session?.user ?? null);

          if (data.session?.user?.id) {
            await loadUserRole(data.session.user.id);
            void registerToken(data.session.user.id);
          }
        }
      } catch (error) {
        console.error("Gagal memulihkan sesi:", error);

        if (mounted) {
          setSession(null);
          setUser(null);
          setRole(null);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void restoreSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setUser(null);
    setSession(null);
    setRole(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, role, isLoading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
