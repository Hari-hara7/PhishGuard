"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { type User, signInWithPopup, signInAnonymously, signOut } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, googleProvider, db } from "@/lib/firebase";
import { adminUid } from "@/lib/navigation";
import { defaults, preferences, type Preferences } from "@/lib/preferences";
import { Button } from "@/components/ui/button";
import { Empty, Loading, Notice } from "@/components/ui/controls";
import { Lock, LogIn } from "lucide-react";
import { toast } from "sonner";

function useAccountState() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState(defaults),
    [prefsError, setError] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const unsubscribe = auth.onAuthStateChanged(async (current) => {
      setUser(current);
      setLoading(true);
      setPrefs(defaults);
      setError(false);
      if (current)
        try {
          const data = await getDoc(doc(db, "users", current.uid, "settings", "preferences"));
          if (active && auth.currentUser === current) setPrefs(preferences(data.data()));
        } catch {
          if (active && auth.currentUser === current) setError(true);
        }
      if (active && auth.currentUser === current) setLoading(false);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [attempt]);
  async function authenticate(mode: "google" | "logout" | "anonymous" = "google") {
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "logout") await signOut(auth);
      else if (mode === "anonymous") await signInAnonymously(auth);
      else await signInWithPopup(auth, googleProvider);
      toast.success(mode === "logout" ? "Signed out" : "Signed in");
    } catch {
      toast.error(
        mode === "logout"
          ? "Could not sign out. Try again."
          : "Sign-in failed. Check your connection and allow pop-ups.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save(next: Preferences) {
    if (!user || user !== auth.currentUser) throw Error();
    await setDoc(doc(db, "users", user.uid, "settings", "preferences"), next, { merge: true });
    if (user === auth.currentUser) {
      setPrefs(next);
      setError(false);
    }
  }
  return {
    user,
    isAdmin: user?.uid === adminUid,
    busy,
    loading,
    prefs,
    prefsError,
    save,
    authenticate,
    reload: () => retry((i) => i + 1),
  };
}
const Context = createContext<ReturnType<typeof useAccountState> | null>(null);
export function useAccount() {
  const state = useContext(Context);
  if (!state) throw Error("Account provider required");
  return state;
}
export function AccountProvider({ children }: { children: ReactNode }) {
  const account = useAccountState();
  useEffect(() => {
    document.documentElement.dataset.motion = String(account.prefs.appearance.animationsEnabled);
    document.documentElement.dataset.compact = String(account.prefs.appearance.compactMode);
  }, [account.prefs]);
  return <Context.Provider value={account}>{children}</Context.Provider>;
}
export function SignIn({ full = false }: { full?: boolean }) {
  const { authenticate, busy, loading } = useAccount();
  return (
    <Button variant="light" busy={busy} disabled={loading} onClick={() => authenticate()}>
      {full && <LogIn size={16} />}Sign in{full ? " with Google" : ""}
    </Button>
  );
}
export function Gate({
  children,
  admin = false,
  feature,
}: {
  children: ReactNode;
  admin?: boolean;
  feature: string;
}) {
  const { user, loading, isAdmin } = useAccount();
  if (loading) return <Loading />;
  if (!user)
    return (
      <div className="panel">
        <Empty
          icon={Lock}
          title="Sign in required"
          description={"Sign in with your Google account to " + feature + "."}
        >
          <SignIn full />
        </Empty>
      </div>
    );
  if (admin && !isAdmin) return <Notice>This workspace is restricted to administrators.</Notice>;
  return children;
}
