import {
  addDoc,
  collection,
  query,
  orderBy,
  serverTimestamp,
  onSnapshot,
  writeBatch,
  getDocs,
} from "firebase/firestore";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAccount } from "@/components/layout/Account";
import { db, auth } from "./firebase";
import type { Preferences } from "./preferences";
import { address, classify, type Kind, type Result, type RequestData, type Status } from "./scan";
const keys = { link: "linkScanHistory", email: "emailScanHistory", doc: "docScanHistory" };
const kinds = Object.keys(keys) as Kind[];
export type Entry = {
  id: string;
  kind: Kind;
  label: string;
  status: Status;
  time: number;
  legacy: boolean;
};
export function millis(date: unknown): number {
  if (typeof date === "object" && date && "toMillis" in date && typeof date.toMillis === "function")
    return date.toMillis();
  if (typeof date === "string" || typeof date === "number") return new Date(date).getTime() || 0;
  return 0;
}
function entry(kind: Kind, row: Record<string, unknown>, id: string): Entry {
  const label = String(row.url || row.sender_domain || row.filename || "Unknown");
  return {
    id,
    kind,
    label,
    status: classify(
      typeof row.prediction === "string" ? row.prediction : undefined,
      String(row.risk_level || row.threat_level || ""),
    ),
    time: millis(row.timestamp),
    legacy: row.source !== "api",
  };
}
function remote(uid: string, kind: Kind) {
  return collection(db, "users", uid, kind === "link" ? "scans" : "email_scans");
}
function local(uid: string | undefined, kind: Kind) {
  const list: Record<string, unknown>[] = JSON.parse(localStorage.getItem(keys[kind]) || "[]");
  if (!Array.isArray(list)) throw Error();
  if (kind === "link" && !list.length && !uid) {
    const old = JSON.parse(localStorage.getItem("scanHistory") || "[]");
    if (Array.isArray(old)) return old.map((url) => ({ url }));
  }
  return list.filter((r) => r && (r.user_id || "anonymous") === (uid || "anonymous"));
}
function refresh() {
  window.dispatchEvent(new Event("scan-history"));
}
export async function record(input: RequestData, result: Result, prefs: Preferences, uid?: string) {
  if (
    result.status === "failed" ||
    !prefs.privacy.saveHistory ||
    prefs.privacy.anonymousMode ||
    auth.currentUser?.uid !== uid
  )
    return;
  const { kind } = input;
  const data: Record<string, unknown> = {
    source: "api",
    prediction: result.prediction || result.status,
    user_id: uid || "anonymous",
  };
  try {
    if (input.kind === "link") {
      const url = new URL(address(input.url));
      data.url = url.origin + url.pathname;
    } else if (input.kind === "email")
      data.sender_domain =
        "file" in input ? result.sender_domain || "Email file" : input.sender_domain;
    else data.filename = input.file.name;
    if (result.confidence !== undefined) data.confidence = result.confidence;
    if (result.risk_score !== undefined) data.risk_score = result.risk_score;
    if (result.risk_level) data.risk_level = result.risk_level;
    if (kind === "link" && result.risk_level) data.threat_level = result.risk_level;
    if (uid && kind !== "doc" && prefs.scanning.cloudSync) {
      await addDoc(remote(uid, kind), { ...data, timestamp: serverTimestamp() });
      return;
    }
    const rows = JSON.parse(localStorage.getItem(keys[kind]) || "[]");
    const item = { ...data, timestamp: new Date().toISOString() };
    const saved = [item, ...rows].slice(0, 10);
    localStorage.setItem(keys[kind], JSON.stringify(saved));
    refresh();
  } catch {
    toast.error("Scan complete. Could not save this result to history.");
  }
}
export function useHistory() {
  const { user, loading, prefs } = useAccount();
  const uid = user?.uid;
  const [version, reload] = useState(0);
  const [state, setState] = useState<{
    owner?: string;
    entries: Entry[];
    error: boolean;
    pending: boolean;
  }>();
  const sync = prefs.scanning.cloudSync;
  useEffect(() => {
    if (loading) return;
    const cached: Entry[] = [],
      cloud = new Map<Kind, Entry[]>();
    let error = false;
    function update() {
      setState({
        owner: uid,
        entries: [...cached, ...Array.from(cloud.values()).flat()].sort((a, b) => b.time - a.time),
        error,
        pending: !!uid && sync && cloud.size !== 2,
      });
    }
    const load = () => {
      cached.length = 0;
      for (const kind of kinds) {
        try {
          cached.push(
            ...local(uid, kind).map((item, index) => entry(kind, item, kind + "-local-" + index)),
          );
        } catch {
          error = true;
        }
      }
      update();
    };
    load();
    window.addEventListener("scan-history", load);
    window.addEventListener("storage", load);
    const unsub =
      uid && sync
        ? (["email", "link"] as const).map((kind) =>
            onSnapshot(
              query(remote(uid, kind), orderBy("timestamp", "desc")),
              (snapshot) => {
                cloud.set(
                  kind,
                  snapshot.docs.map((d) =>
                    entry(kind, d.data({ serverTimestamps: "estimate" }), d.id),
                  ),
                );
                update();
              },
              () => {
                error = true;
                cloud.set(kind, []);
                update();
              },
            ),
          )
        : [];
    return () => {
      unsub.forEach((stop) => stop());
      window.removeEventListener("scan-history", load);
      window.removeEventListener("storage", load);
    };
  }, [uid, loading, version, sync]);
  async function clear(kind: Kind) {
    if (uid && kind !== "doc" && sync) {
      const docs = (await getDocs(remote(uid, kind))).docs;
      for (let i = 0; i < docs.length; i += 450) {
        const batch = writeBatch(db);
        docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    const rows = JSON.parse(localStorage.getItem(keys[kind]) || "[]");
    const rest = rows.filter(
      (r: { user_id?: string }) => r && (r.user_id || "anonymous") !== (uid || "anonymous"),
    );
    if (rest.length) localStorage.setItem(keys[kind], JSON.stringify(rest));
    else localStorage.removeItem(keys[kind]);
    if (!uid && kind === "link") localStorage.removeItem("scanHistory");
    refresh();
  }
  const current = state?.owner === uid ? state : undefined;
  return {
    entries: current?.entries || [],
    pending: loading || !current || current.pending,
    error: current?.error,
    clear,
    retry: () => reload((i) => i + 1),
  };
}
