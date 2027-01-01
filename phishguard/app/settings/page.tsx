"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Upload, Save, LogOut } from "lucide-react";
import { toast } from "sonner";
import { defaults, devicePreferences, preferences, type Preferences } from "@/lib/preferences";
import { download } from "@/lib/collections";
import { useAccount, Gate } from "@/components/layout/Account";
import { Page, Panel } from "@/components/ui/page";
import { Choice, Confirm, Notice, Badge, CopyButton } from "@/components/ui/controls";
import { Button } from "@/components/ui/button";
const groups = [
  [
    "privacy",
    "Privacy",
    [
      [
        "saveHistory",
        "Save scan history",
        "Keep the result and site path, sender domain or file name. URL queries, email text and document contents are excluded.",
      ],
      ["anonymousMode", "Private scanning", "Pause all history writes while you scan."],
      [
        "shareAnalytics",
        "Usage analytics",
        "Send page paths to Google Analytics to help improve PhishGuard.",
      ],
    ],
  ],
  [
    "scanning",
    "Storage",
    [
      [
        "cloudSync",
        "Sync URL and email history",
        "Use your account for these results. Turn off to use this device only. Document results always stay on this device.",
      ],
    ],
  ],
  [
    "notifications",
    "Notifications",
    [
      ["scanComplete", "Scan completion", "Show a notification after a scan finishes."],
      [
        "threatDetected",
        "Threat alerts",
        "Show an extra warning for suspicious and malicious results.",
      ],
    ],
  ],
  [
    "appearance",
    "Appearance",
    [
      ["compactMode", "Compact layout", "Reduce spacing in panels and lists."],
      ["animationsEnabled", "Motion", "Allow subtle transitions when your device allows motion."],
    ],
  ],
] as const;
function Editor() {
  const { user, prefs, deviceOnly, save, reconnect, busy, authenticate } = useAccount();
  const [draft, set] = useState<Preferences>(prefs),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(false),
    [connecting, setConnecting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(prefs);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function commit(local = false) {
    setSaving(true);
    setError(false);
    try {
      const saved = await save(draft, local);
      set(saved.prefs);
      toast.success(
        saved.source === "device" ? "Preferences saved on this device" : "Preferences saved",
      );
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  async function connect() {
    setConnecting(true);
    try {
      await reconnect();
      toast.success("Account settings loaded");
    } catch {
      toast.error("Account settings are still unavailable. Your device settings are unchanged.");
    } finally {
      setConnecting(false);
    }
  }
  if (!user) return null;
  return (
    <>
      <Panel className="pad stack">
        <div className="between">
          <h2>Account</h2>
          <Button size="sm" busy={busy} onClick={() => authenticate("logout")}>
            <LogOut size={16} />
            Sign out
          </Button>
        </div>
        <div className="between">
          <div>
            {user.displayName || "Anonymous"}
            <p>{user.email}</p>
          </div>
          <CopyButton label="Copy user ID" value={user.uid} />
        </div>
      </Panel>
      {deviceOnly && (
        <Notice tone="info">
          <strong>Device settings</strong>
          <p>
            Changes apply to this account in this browser. Loading account settings replaces these
            choices without uploading them.
          </p>
          <Button
            size="sm"
            className="mt-2"
            disabled={dirty || saving}
            busy={connecting}
            onClick={connect}
          >
            Load account settings
          </Button>
        </Notice>
      )}
      <fieldset className="stack" disabled={saving || connecting}>
        {groups.map(([group, title, options]) => (
          <Panel className="pad" key={group}>
            <h2 className="mb-2">{title}</h2>
            <div className="divided">
              {options.map(([key, label, note]) => {
                const checked = (draft[group] as Record<string, boolean>)[key];
                return (
                  <Choice
                    key={key}
                    label={label}
                    note={
                      deviceOnly && key === "cloudSync"
                        ? "Load your account settings to use cloud sync."
                        : note
                    }
                    disabled={deviceOnly && key === "cloudSync"}
                    checked={checked}
                    onChange={() =>
                      set({ ...draft, [group]: { ...draft[group], [key]: !checked } })
                    }
                  />
                );
              })}
            </div>
          </Panel>
        ))}
        <div className="actions">
          <Button
            onClick={() =>
              download(
                "phishguard-settings.json",
                JSON.stringify(draft, null, 2),
                "application/json",
              )
            }
          >
            <Download size={16} />
            Export
          </Button>
          <Button onClick={() => file.current?.click()}>
            <Upload size={16} />
            Import
          </Button>
          <input
            hidden
            type="file"
            accept=".json"
            ref={file}
            onChange={async (e) => {
              const item = e.target.files?.[0];
              e.target.value = "";
              if (!item) return;
              try {
                if (item.size > 65536) throw Error();
                const imported = preferences(JSON.parse(await item.text()), true);
                set(deviceOnly ? devicePreferences(imported) : imported);
                toast.info("Review your imported preferences before saving.");
              } catch {
                toast.error("Choose a valid PhishGuard settings JSON file.");
              }
            }}
          />
          <Confirm
            title="Reset preferences?"
            description="This replaces the current draft with defaults. Save changes to apply them."
            action="Reset"
            onConfirm={() => set(deviceOnly ? devicePreferences(defaults) : defaults)}
          >
            <Button variant="ghost">Reset defaults</Button>
          </Confirm>
        </div>
      </fieldset>
      <div className="panel pad stack save-bar" data-unsaved={dirty}>
        {error &&
          (deviceOnly ? (
            <Notice>Couldn’t save preferences. Check that your browser allows site storage.</Notice>
          ) : (
            <Notice>
              Couldn’t save to your account. Try again or keep these preferences here with cloud
              sync off.{" "}
              <Button variant="link" onClick={() => commit(true)}>
                Save on this device
              </Button>
            </Notice>
          ))}
        <div className="between">
          {dirty ? (
            <Badge tone="warning">Unsaved changes</Badge>
          ) : (
            <small>{deviceOnly ? "Using device settings" : "Preferences up to date"}</small>
          )}
          <div className="actions">
            {dirty && (
              <Button
                disabled={saving}
                onClick={() => {
                  set(prefs);
                  setError(false);
                }}
              >
                Discard
              </Button>
            )}
            <Button
              variant="primary"
              busy={saving}
              disabled={!dirty || connecting}
              onClick={() => commit()}
            >
              <Save size={16} />
              Save changes
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
export default function Settings() {
  const { user, deviceOnly } = useAccount();
  return (
    <Page narrow title="Settings" subtitle="Manage your account and scanning preferences.">
      <Gate feature="manage your preferences">
        <Editor key={String(user?.uid) + "-" + deviceOnly} />
      </Gate>
    </Page>
  );
}
