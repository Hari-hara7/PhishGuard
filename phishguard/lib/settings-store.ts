import { doc, getDocFromServer, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import {
  devicePreferences,
  preferences,
  readCloudPreferences,
  type PreferenceSource,
  type PreferenceState,
  type Preferences,
} from "./preferences";

const key = (uid: string) => "phishguard:preferences:" + uid;

function cachedState(uid: string): PreferenceState | undefined {
  try {
    const raw = localStorage.getItem(key(uid));
    if (!raw) return;
    const data = JSON.parse(raw);
    const prefs = preferences(data.prefs, true);
    if (data.source === "device") return { prefs: devicePreferences(prefs), source: "device" };
    if (data.source === "settings" || data.source === "account")
      return { prefs, source: data.source };
  } catch {
    // A blocked browser store or an invalid cache must not prevent an account read.
  }
}

function remember(uid: string, state: PreferenceState) {
  if (auth.currentUser?.uid !== uid) throw Error("Account changed");
  try {
    localStorage.setItem(key(uid), JSON.stringify(state));
  } catch {
    if (state.source === "device") throw Error("Device storage unavailable");
  }
}

export async function loadSettings(uid: string, reconnect = false): Promise<PreferenceState> {
  const cached = cachedState(uid);
  // An explicit device edit stays private until the user chooses to return to account settings.
  if (cached?.source === "device" && !reconnect) return cached;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const account = doc(db, "users", uid);
    const state = await Promise.race([
      readCloudPreferences(
        async () => (await getDocFromServer(doc(account, "settings", "preferences"))).data(),
        async () => (await getDocFromServer(account)).get("phishguardPreferences"),
        cached?.source === "device" ? undefined : cached?.prefs,
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("Settings read timed out")), 8000);
      }),
    ]);
    remember(uid, state);
    return state;
  } catch (error) {
    if (reconnect) throw error;
    return { prefs: devicePreferences(cached?.prefs), source: "device" };
  } finally {
    clearTimeout(timer);
  }
}

export async function saveSettings(uid: string, source: PreferenceSource, next: Preferences) {
  if (auth.currentUser?.uid !== uid) throw Error("Account changed");
  const prefs = source === "device" ? devicePreferences(next) : next;
  const account = doc(db, "users", uid);
  if (source === "settings") {
    await setDoc(doc(account, "settings", "preferences"), prefs, { merge: true });
  } else if (source === "account") {
    await setDoc(account, { phishguardPreferences: prefs }, { merge: true });
  }
  const state = { source, prefs };
  remember(uid, state);
  return state;
}
