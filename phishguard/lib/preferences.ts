export const defaults = {
  notifications: { scanComplete: true, threatDetected: true },
  privacy: { saveHistory: true, anonymousMode: false, shareAnalytics: false },
  scanning: { cloudSync: true },
  appearance: { compactMode: false, animationsEnabled: true },
};
export type Preferences = typeof defaults;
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
