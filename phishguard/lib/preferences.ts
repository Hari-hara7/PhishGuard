export const defaults = {
  notifications: { scanComplete: true, threatDetected: true },
  privacy: { saveHistory: true, anonymousMode: false, shareAnalytics: false },
  scanning: { cloudSync: true },
  appearance: { compactMode: false, animationsEnabled: true },
};
export type Preferences = typeof defaults;
export type PreferenceSource = "settings" | "account" | "device";
export type PreferenceState = { prefs: Preferences; source: PreferenceSource };

export function devicePreferences(saved?: Preferences): Preferences {
  // Never turn history on during an outage without a known choice for this account.
  return {
    ...(saved ?? defaults),
    privacy: saved?.privacy ?? { ...defaults.privacy, saveHistory: false },
    scanning: { cloudSync: false },
  };
}

export async function readCloudPreferences(
  readSettings: () => Promise<unknown>,
  readAccount: () => Promise<unknown>,
  cached?: Preferences,
): Promise<PreferenceState> {
  let source: PreferenceSource = "settings";
  try {
    const settings = await readSettings();
    if (settings !== undefined) return { prefs: preferences(settings), source };
  } catch (error) {
    if ((error as { code?: string })?.code !== "permission-denied") throw error;
    // Older rules grant owners access to users/{uid} but omit its settings subcollection.
    source = "account";
  }

  // Also recover preferences saved under older rules after the subcollection becomes readable.
  try {
    const account = await readAccount();
    if (account !== undefined) return { prefs: preferences(account), source };
  } catch (error) {
    if (source !== "settings" || (error as { code?: string })?.code !== "permission-denied")
      throw error;
  }
  return { prefs: cached ?? defaults, source };
}
export function preferences(data: unknown, strict = false): Preferences {
  const source = data as Record<string, Record<string, unknown>>;
  let found = false;
  const entries = Object.entries(defaults).map(([group, settings]) => [
    group,
    Object.fromEntries(
      Object.entries(settings).map(([key, value]) => {
        const v = source?.[group]?.[key];
        if (typeof v === "boolean") {
          found = true;
          return [key, v];
        }
        if (strict && v !== undefined) throw Error();
        return [key, value];
      }),
    ),
  ]);
  if (strict && !found) throw Error();
  return Object.fromEntries(entries);
}
