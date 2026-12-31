export type Kind = "link" | "email" | "doc";
export type Status = "safe" | "malicious" | "suspicious" | "inconclusive" | "failed";
export type Result = {
  status: Status;
  prediction?: string;
  confidence?: number;
  risk_level?: string;
  risk_score?: number;
  verdict?: string;
  warnings?: string[];
  indicators?: Record<string, string[]>;
  extracted_text?: string;
  error?: string;
};
export type RequestData =
  | { kind: "link"; url: string }
  | { kind: "email"; text_content: string; sender_domain: string }
  | { kind: "doc"; file: File };
export const names = { link: "URL", email: "Email", doc: "Document" };
export const statusLabels = {
  safe: "Safe",
  suspicious: "Suspicious",
  malicious: "Malicious",
  inconclusive: "Inconclusive",
  failed: "Analysis failed",
};
export const limitMB = 10;
export function domain(value: string) {
  const match = value.trim().match(/<([^<>]+)>$/);
  const parts = (match?.[1] || value.trim()).split("@");
  if (parts.length > 2 || !parts[0] || /\s/.test(parts[0])) return "";
  const host = parts[parts.length - 1].toLowerCase();
  return host.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
    ? host
    : "";
}
export function validUrl(value: string) {
  const s = value.trim();
  if (
    !s ||
    s.startsWith("/") ||
    /^[a-z]+:(?!\/\/|\d+)/i.test(s) ||
    /[\s\\]/.test(s) ||
    /^(?!https?:\/\/)[a-z]+:\/\//i.test(s)
  )
    return false;
  try {
    const url = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
    return (
      !url.username &&
      !url.password &&
      Boolean(
        domain(url.hostname) ||
        /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname) ||
        url.hostname.startsWith("[") ||
        url.hostname === "localhost",
      )
    );
  } catch {
    return false;
  }
}
export function address(value: string) {
  return /^https?:\/\//i.test(value.trim()) ? value.trim() : "https://" + value.trim();
}
export function takeParams() {
  const params = new URLSearchParams(
    location.hash.length > 1 ? location.hash.slice(1) : location.search,
  );
  if (["sender", "body", "url", "subject", "autoScan"].some((k) => params.has(k))) {
    history.replaceState(history.state, "", location.pathname);
  }
  return params;
}
export function classify(prediction?: string, risk?: string): Status {
  const label = prediction?.trim().toLowerCase() || "";
  if (["phishing", "fake", "phishing/fake", "malicious", "dangerous"].includes(label))
    return "malicious";
  if (["error", "failed", "analysis failed"].includes(label)) return "failed";
  if (label === "suspicious" || ["medium", "high"].includes(risk?.toLowerCase() || ""))
    return "suspicious";
  if (["legit", "legitimate", "safe"].includes(label)) return "safe";
  return "inconclusive";
}
function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((i) => typeof i === "string") : [];
}
function string(value: unknown) {
  return typeof value === "string" ? value : undefined;
}
function score(value: unknown) {
  return typeof value === "number" && value >= 0 && value <= 100 ? value : undefined;
}
export function parseResult(raw: unknown): Result {
  const data = raw as Record<string, unknown>;
  const prediction = string(data?.prediction);
  if (
    !prediction?.trim() ||
    data.error ||
    data.success === false ||
    ["error", "failed"].includes(String(data.status).toLowerCase())
  )
    return { status: "failed", error: "The service did not return a valid assessment." };
  const risk_level = string(data.risk_level) || string(data.threat_level);
  const confidence = score(data.confidence);
  const indicators = Object.fromEntries(
    Object.entries(data.indicators || {})
      .map(([k, v]) => [k, strings(v)] as const)
      .filter(([, v]) => v.length),
  );
  return {
    prediction,
    status: classify(prediction, risk_level),
    risk_level,
    risk_score: score(data.risk_score),
    confidence: confidence !== undefined && confidence > 1 ? confidence / 100 : confidence,
    verdict: string(data.verdict),
    warnings: strings(data.warnings),
    indicators,
    extracted_text: string(data.extracted_text),
  };
}
export async function analyze(input: RequestData, signal: AbortSignal): Promise<Result> {
  const { kind, ...payload } = input;
  const base =
    process.env.NEXT_PUBLIC_SCAN_API_URL ||
    (kind === "doc" ? "http://127.0.0.1:8000" : "http://localhost:8000");
  const form = new FormData();
  if (input.kind === "doc") form.append("file", input.file);
  try {
    const response = await fetch(base.replace(/\/$/, "") + "/scan/" + kind + "/", {
      method: "POST",
      signal,
      cache: "no-store",
      referrerPolicy: "no-referrer",
      ...(kind === "doc"
        ? { body: form }
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
    });
    if (!response.ok) {
      const detail =
        response.status === 400 && kind === "doc"
          ? "Use a PDF, DOCX or TXT file with at least 10 characters of readable text."
          : response.status === 413
            ? "Choose a smaller file."
            : response.status === 422
              ? "Review the submitted fields and try again."
              : "The analysis service returned an error. Try again later.";
      return { status: "failed", error: detail };
    }
    return parseResult(await response.json());
  } catch {
    return {
      status: "failed",
      error: signal.aborted
        ? "The request timed out. Try again."
        : "Could not reach the analysis service. Check your connection and try again.",
    };
  }
}
