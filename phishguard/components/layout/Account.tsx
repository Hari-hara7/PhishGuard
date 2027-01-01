"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { type User, signInWithPopup, signInAnonymously, signOut } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import { adminUid } from "@/lib/navigation";
import { defaults, type Preferences, type PreferenceState } from "@/lib/preferences";
import { loadSettings, saveSettings } from "@/lib/settings-store";
import { Button } from "@/components/ui/button";
import { Empty, Loading, Notice } from "@/components/ui/controls";
import { Lock, LogIn } from "lucide-react";
import { toast } from "sonner";

function useAccountState() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<PreferenceState>({
    prefs: defaults,
    source: "settings",
  });
  useEffect(() => {
    let generation = 0;
    const unsubscribe = auth.onAuthStateChanged(async (current) => {
      const request = ++generation;
      setUser(current);
      setLoading(true);
      setSettings({ prefs: defaults, source: "settings" });
      const loaded = current && (await loadSettings(current.uid));
      if (request !== generation || current?.uid !== auth.currentUser?.uid) return;
      if (loaded) setSettings(loaded);
      setLoading(false);
    });
    return () => {
      generation++;
      unsubscribe();
    };
  }, []);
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
  async function save(next: Preferences, deviceOnly = false) {
    if (!user || user.uid !== auth.currentUser?.uid) throw Error();
    const saved = await saveSettings(user.uid, deviceOnly ? "device" : settings.source, next);
    if (user.uid === auth.currentUser?.uid) setSettings(saved);
    return saved;
  }
  async function reconnect() {
    if (!user || user.uid !== auth.currentUser?.uid) throw Error();
    const loaded = await loadSettings(user.uid, true);
    if (user.uid === auth.currentUser?.uid) setSettings(loaded);
  }
  return {
    user,
    isAdmin: user?.uid === adminUid,
    busy,
    loading,
    prefs: settings.prefs,
    deviceOnly: settings.source === "device",
    save,
    reconnect,
    authenticate,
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
