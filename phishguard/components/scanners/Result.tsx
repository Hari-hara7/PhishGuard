import { CircleHelp, ShieldAlert, ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";
import { Badge, CopyButton } from "@/components/ui/controls";
import { statusLabels, type Status, type Result } from "@/lib/scan";

const icons = {
  safe: ShieldCheck,
  suspicious: ShieldAlert,
  malicious: ShieldX,
  inconclusive: CircleHelp,
  failed: TriangleAlert,
};
const advice = {
  safe: "The scanner found no signs of phishing. Verify the source before sharing sensitive information.",
  suspicious: "Check the sender through a trusted channel before opening links or attachments.",
  malicious:
    "Avoid interacting with this content. Report the attempt and contact the organization directly.",
  inconclusive: "The scanner could not give a clear verdict. Verify the source independently.",
  failed: "No assessment is available. Treat the content as unverified until you can scan it.",
};
export function StatusBadge({ status }: { status: Status }) {
  const Icon = icons[status];
  return (
    <Badge tone={status}>
      <Icon size={14} />
      {statusLabels[status]}
    </Badge>
  );
}
export function ScanResult({ result: r, label }: { result: Result; label: string }) {
  const Icon = icons[r.status];
  const metrics = [
    r.confidence !== undefined &&
      "Model confidence " + Number((r.confidence * 100).toFixed(1)) + "%",
    r.risk_level && "Risk level " + r.risk_level,
    r.risk_score !== undefined && "Risk score " + r.risk_score + "/100",
  ].filter(Boolean);
  const summary = [
    label,
    statusLabels[r.status],
    ...metrics,
    r.verdict,
    ...(r.warnings || []),
    advice[r.status],
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <section className="assessment stack" role={r.status === "failed" ? "alert" : "status"}>
      <div className="between">
        <h2 className="row" data-tone={r.status}>
          <Icon size={22} />
          {statusLabels[r.status]}
        </h2>
        {r.status !== "failed" && <CopyButton label="Copy result" value={summary} />}
      </div>
      <div>
        <p className="small mono mb-2">{label}</p>
        {r.error && <div className="mb-2">{r.error}</div>}
        <p>{advice[r.status]}</p>
      </div>
      {!!metrics.length && (
        <div className="actions">
          {metrics.map((m) => (
            <Badge key={String(m)}>{m}</Badge>
          ))}
        </div>
      )}
      {r.status === "suspicious" && r.prediction?.toLowerCase() === "legitimate" ? (
        <p>
          The model classified the text as legitimate, but the document risk check flagged
          indicators for review.
        </p>
      ) : (
        r.verdict && <p>Model assessment · {r.verdict}</p>
      )}
      {!!r.warnings?.length && (
        <ul className="list-disc pl-5">
          {r.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
      {r.indicators &&
        Object.entries(r.indicators).map(([key, list]) => (
          <div className="actions" key={key}>
            <strong className="capitalize">{key.replaceAll("_", " ")}</strong>
            {list.map((item, i) => (
              <Badge tone="warning" key={i}>
                {item}
              </Badge>
            ))}
          </div>
        ))}
      {r.extracted_text && (
        <details>
          <summary>Extracted text</summary>
          <pre className="mt-3 max-h-64 overflow-auto">{r.extracted_text}</pre>
        </details>
      )}
    </section>
  );
}
