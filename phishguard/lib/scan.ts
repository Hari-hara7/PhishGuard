export type Kind = "link" | "email" | "doc";
export type Status = "safe" | "malicious" | "suspicious" | "inconclusive" | "failed";
type PageSummary = {
  status: "checked" | "limited" | "unavailable";
  note: string;
  rendering?: "static" | "javascript" | "fallback";
  script_files?: number;
  forms?: number;
  sensitive_fields?: number;
  links?: number;
};
export type Result = {
  status: Status;
  page?: PageSummary;
  prediction?: string;
  confidence?: number;
  risk_level?: string;
  risk_score?: number;
  verdict?: string;
  warnings?: string[];
  indicators?: Record<string, string[]>;
  extracted_text?: string;
  model_prediction?: string;
  model_version?: string;
  hostname?: string;
  sender_domain?: string;
  attachment_count?: number;
  links?: { hostname: string; status: Status; risk_score: number }[];
  findings?: { category: string; reason: string; severity: string }[];
  limitations?: string[];
  error?: string;
};
export type RequestData =
  | { kind: "link"; url: string; inspectPage?: boolean; renderJavaScript?: boolean }
  | { kind: "email"; text_content: string; sender_domain: string }
  | { kind: "doc"; file: File }
  | { kind: "email"; file: File };
export const names = { link: "URL", email: "Email", doc: "Document" };
export const statusLabels = {
  safe: "Safe",
  suspicious: "Suspicious",
  malicious: "Malicious",
  inconclusive: "Inconclusive",
  failed: "Analysis failed",
};
export const limitMB = 10;
export const emailFileMB = 2;
export const maxBatch = 25;
export const maxEmail = 100000;
export function apiUrl(path: string) {
  const origin =
    process.env.NEXT_PUBLIC_SCAN_API_URL ||
    (path.startsWith("/scan/doc") ? "http://127.0.0.1:8000" : "http://localhost:8000");
  return origin.replace(/\/$/, "") + path;
}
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
    s.length > 4096 ||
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
function isStatus(value: unknown): value is Status {
  return typeof value === "string" && Object.hasOwn(statusLabels, value);
}
function parsePage(value: unknown): PageSummary | undefined {
  if (!value || typeof value !== "object") return;
  const { status, note, forms, sensitive_fields, links, rendering, script_files } = value as PageSummary;
  if (typeof note !== "string" || !note.trim()) return;
  if (status === "unavailable") return { status, note };
  if (
    (status === "checked" || status === "limited") &&
    [forms, sensitive_fields, links].every(
      (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0,
    )
  )
    return { status, note, forms, sensitive_fields, links,
      ...(rendering==="static"||rendering==="javascript"||rendering==="fallback"?{rendering}:{}),
      ...(typeof script_files==="number"&&Number.isSafeInteger(script_files)&&script_files>=0?{script_files}:{})
    };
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
  const findings = Array.isArray(data.findings)
    ? data.findings.filter(
        (f) =>
          typeof f?.category === "string" &&
          typeof f.reason === "string" &&
          ["low", "medium", "high"].includes(f.severity),
      )
    : [];
  const links = Array.isArray(data.links)
    ? data.links.filter(
        (l) =>
          typeof l?.hostname === "string" &&
          isStatus(l.status) &&
          score(l.risk_score) !== undefined,
      )
    : [];
  const derived = classify(prediction, risk_level);
  const page = parsePage(data.page);
  const status =
    isStatus(data.status) && data.status !== "safe" && derived !== "failed" ? data.status : derived;
  return {
    prediction,
    status:
      status === "safe" && data.page != null && page?.status !== "checked"
        ? "inconclusive"
        : status,
    page,
    findings,
    links,
    limitations: strings(data.limitations),
    model_prediction: string(data.model_prediction),
    model_version: string(data.model_version),
    hostname: string(data.hostname),
    sender_domain: string(data.sender_domain),
    attachment_count: typeof data.attachment_count === "number" ? data.attachment_count : undefined,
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
  const checkPage = input.kind === "link" && input.inspectPage;
  const path = checkPage
    ? "/scan/link/page/"
    : "/scan/" + kind + ("file" in input && kind === "email" ? "/file/" : "/");
  const form = new FormData();
  if ("file" in input) form.append("file", input.file);
  try {
    const response = await fetch(apiUrl(path), {
      method: "POST",
      signal,
      cache: "no-store",
      referrerPolicy: "no-referrer",
      ...("file" in input
        ? { body: form }
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input.kind === "link" ? {
              url: input.url,
              ...(checkPage && input.renderJavaScript ? {render_javascript:true} : {}),
            } : payload),
          }),
    });
    if (!response.ok) {
      const returned = await response.json().catch(() => null);
      const detail =
        [400, 413, 422].includes(response.status) &&
        typeof returned?.detail === "string" &&
        returned.detail.length <= 180
          ? returned.detail
          : response.status === 400 && kind === "doc"
            ? "Use a PDF, DOCX or TXT file with at least 10 characters of readable text."
            : response.status === 413
              ? "Choose a smaller file."
              : response.status === 422
                ? "Review the submitted fields and try again."
                : "The analysis service returned an error. Try again later.";
      return { status: "failed", error: detail };
    }
    const result = parseResult(await response.json());
    if (checkPage && !result.page)
      return {
        status: "failed",
        error: "The service did not return a page inspection. Try an address-only scan.",
      };
    return result;
  } catch {
    return {
      status: "failed",
      error: signal.aborted
        ? "The request timed out. Try again."
        : "Could not reach the analysis service. Check your connection and try again.",
    };
  }
}
