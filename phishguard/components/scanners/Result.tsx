import { CircleHelp, ShieldAlert, ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";
import Link from "next/link";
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
  safe: "The scanner found no strong signs of phishing. Verify the source before sharing sensitive information.",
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
    r.model_prediction && "Model prediction · " + r.model_prediction,
    r.confidence !== undefined &&
      "Model confidence " + Number((r.confidence * 100).toFixed(1)) + "%",
    r.risk_level && "Risk level " + r.risk_level,
    r.risk_score !== undefined && "Risk score " + r.risk_score + "/100",
  ].filter(Boolean);
  const summary = [
    r.hostname || r.sender_domain || (label.includes("://") ? "URL scan" : label),
    statusLabels[r.status],
    ...metrics,
    r.page && "Website content · " + r.page.status,
    r.page?.rendering==="javascript" && "JavaScript rendered",
    r.verdict,
    ...(r.warnings || []),
    ...(r.links || []).map((link) => link.hostname + " · " + statusLabels[link.status]),
    ...(r.limitations || []),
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
        {r.sender_domain && r.sender_domain !== label && (
          <p className="small mb-2">Sender domain · {r.sender_domain}</p>
        )}
        {r.attachment_count !== undefined && (
          <p className="small mb-2">Attachments · {r.attachment_count}</p>
        )}
        <p>{advice[r.status]}</p>
      </div>
      {!!metrics.length && (
        <div className="actions">
          {metrics.map((m) => (
            <Badge key={String(m)}>{m}</Badge>
          ))}
        </div>
      )}
      {r.page && (
        <div className="page-review">
          <div className="between">
            <h3>Website content</h3>
            <Badge tone={r.page.status === "checked" ? "neutral" : "warning"}>
              {r.page.status === "checked"
                ? r.page.rendering==="javascript"?"JavaScript rendered":"HTML checked"
                : r.page.status === "limited"
                  ? "Partial check"
                  : "Address only"}
            </Badge>
          </div>
          {r.page.status !== "unavailable" && (
            <div className="actions mt-3">
              <Badge>Forms · {r.page.forms}</Badge>
              <Badge>Sensitive fields · {r.page.sensitive_fields}</Badge>
              <Badge>Links examined · {r.page.links}</Badge>
              {r.page.rendering==="javascript" && r.page.status==="limited" && <Badge>JavaScript rendered</Badge>}
              {r.page.rendering==="javascript" && !!r.page.script_files && <Badge>Script files · {r.page.script_files}</Badge>}
              {r.page.rendering==="fallback" && <Badge tone="warning">HTML only</Badge>}
            </div>
          )}
          <p className="small mt-3">{r.page.note}</p>
        </div>
      )}
      {!!r.findings?.length ? (
        <div>
          <h3>What raised concern</h3>
          <ul className="evidence divided">
            {r.findings.map((f, i) => (
              <li key={i}>
                <div className="between">
                  <strong>{f.category}</strong>
                  <Badge
                    tone={
                      f.severity === "high"
                        ? "malicious"
                        : f.severity === "medium"
                          ? "suspicious"
                          : "neutral"
                    }
                  >
                    {f.severity}
                  </Badge>
                </div>
                <p>{f.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        !!r.warnings?.length && (
          <ul className="list-disc pl-5">
            {r.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )
      )}
      {!!r.links?.length && (
        <div>
          <h3>Embedded links checked · {r.links.length}</h3>
          <ul className="divided linked-domains">
            {r.links.map((link, i) => (
              <li className="between" key={i}>
                <span className="mono">{link.hostname}</span>
                <span className="actions">
                  <small>{link.risk_score}/100</small>
                  <StatusBadge status={link.status} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!r.limitations?.some((item) => item !== r.page?.note) && (
        <div>
          <h3>Scan limits</h3>
          <ul className="list-disc pl-5 text-sm mt-2">
            {r.limitations
              .filter((item) => item !== r.page?.note)
              .map((v, i) => (
                <li key={i}>{v}</li>
              ))}
          </ul>
        </div>
      )}
      {r.indicators && Object.keys(r.indicators).length > 0 && (
        <details>
          <summary>Matched terms and domains</summary>
          <div className="stack mt-3">
            {Object.entries(r.indicators).map(([key, list]) => (
              <div className="actions" key={key}>
                <strong className="capitalize">{key.replaceAll("_", " ")}</strong>
                {list.map((item, i) => (
                  <Badge tone="warning" key={i}>
                    {item}
                  </Badge>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
      {r.model_prediction ? (
        <details className="model-info">
          <summary>How this was scored</summary>
          <p>
            Model prediction · {r.model_prediction}
            {r.model_version && " · v" + r.model_version}
          </p>
          <p>
            Confidence applies to the model prediction alone. The risk score combines the model with
            contextual checks to help prioritize review. Neither measures your chance of being
            harmed.
          </p>
          <p>
            <Link href="/models" className="model-source">
              View model data and test results
            </Link>
          </p>
        </details>
      ) : (
        r.verdict && <p>{r.verdict}</p>
      )}
      {r.extracted_text && (
        <details>
          <summary>
            Extracted text{r.extracted_text.length >= 5000 ? " · First 5,000 characters" : ""}
          </summary>
          <pre className="mt-3 max-h-64 overflow-auto">{r.extracted_text}</pre>
        </details>
      )}
    </section>
  );
}
