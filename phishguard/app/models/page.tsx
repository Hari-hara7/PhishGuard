"use client";
import { useState, useEffect } from "react";
import { RefreshCw, Activity, Database, ExternalLink } from "lucide-react";
import { Page, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Badge, Loading, Empty, Notice } from "@/components/ui/controls";
import { apiUrl, names, type Kind } from "@/lib/scan";

interface Report {
  kind: Kind;
  version: string;
  algorithm: string;
  source: string;
  unique: number;
  original_unique: number;
  supplement_rows: number;
  excluded_conflicts: number;
  phishing: number;
  legitimate: number;
  train: number;
  test: number;
  groups: number;
  held_out_groups: number;
  metrics: {
    precision: number;
    recall: number;
    f1: number;
    true_positive: number;
    false_negative: number;
    false_positive: number;
    true_negative: number;
  };
}
type ModelData = { version: string; models: Report[] };
function isReport(m: Report) {
  const counts = [
    m.unique,
    m.original_unique,
    m.supplement_rows,
    m.excluded_conflicts,
    m.phishing,
    m.legitimate,
    m.train,
    m.test,
    m.held_out_groups,
    m.metrics.true_positive,
    m.metrics.false_negative,
    m.metrics.false_positive,
    m.metrics.true_negative,
  ];
  return (
    Object.hasOwn(names, m.kind) &&
    typeof m.version === "string" &&
    typeof m.source === "string" &&
    m.unique > 0 &&
    m.train + m.test === m.unique &&
    counts.every((n) => Number.isSafeInteger(n) && n >= 0) &&
    [m.metrics.precision, m.metrics.recall, m.metrics.f1].every(
      (n) => Number.isFinite(n) && n >= 0 && n <= 1,
    )
  );
}
function number(n: number) {
  return n.toLocaleString();
}
function percent(n: number) {
  return (n * 100).toFixed(1) + "%";
}
function Model({ model: m }: { model: Report }) {
  return (
    <article className="model-row stack">
      <div className="between">
        <div>
          <h2>{names[m.kind]} model</h2>
          <small>
            {m.algorithm === "SGDClassifier"
              ? "Linear classifier · Domain character patterns"
              : "Logistic regression · Words and phrases"}
          </small>
        </div>
        <Badge>v{m.version}</Badge>
      </div>
      <div className="model-measures">
        <div>
          Unique samples<strong>{number(m.unique)}</strong>
        </div>
        <div>
          Precision<strong>{percent(m.metrics.precision)}</strong>
        </div>
        <div>
          Recall<strong>{percent(m.metrics.recall)}</strong>
        </div>
        <div>
          F1 score<strong>{percent(m.metrics.f1)}</strong>
        </div>
      </div>
      <div>
        <div className="between small">
          <span>Training · {number(m.train)}</span>
          <span>Held out · {number(m.test)}</span>
        </div>
        <div className="track mt-2">
          <div style={{ width: (m.train / m.unique) * 100 + "%" }} />
        </div>
      </div>
      <details>
        <summary>Training and evaluation details</summary>
        <dl className="model-facts divided mt-3">
          {Object.entries({
            "Original examples after normalization": m.original_unique,
            ["Additional examples · " + m.source]: m.supplement_rows,
            "Conflicting labels excluded": m.excluded_conflicts,
            "Phishing examples": m.phishing,
            "Legitimate examples": m.legitimate,
            "Separate evaluation groups": m.held_out_groups,
            "Phishing identified": m.metrics.true_positive,
            "Phishing missed": m.metrics.false_negative,
            "False alarms": m.metrics.false_positive,
            "Legitimate identified": m.metrics.true_negative,
          }).map(([key, value]) => (
            <div className="between" key={key}>
              <dt>{key}</dt>
              <dd className="mono">{number(value)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </article>
  );
}
export default function Models() {
  const [data, setData] = useState<ModelData>(),
    [failed, setFailed] = useState(false),
    [version, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    setData(undefined);
    setFailed(false);
    fetch(apiUrl("/models"), {
      signal: controller.signal,
      cache: "no-store",
      referrerPolicy: "no-referrer",
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const d: ModelData = await res.json();
        if (
          !Array.isArray(d?.models) ||
          d.models.length !== 3 ||
          typeof d.version !== "string" ||
          !d.models.every(isReport) ||
          new Set(d.models.map((m) => m.kind)).size !== 3
        )
          throw Error();
        if (active) setData(d);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [version]);
  return (
    <Page
      narrow
      title="Detection models"
      subtitle="Explore the data behind each scanner and see where the models make mistakes."
      action={
        <Button disabled={!failed && !data} onClick={() => retry((i) => i + 1)}>
          <RefreshCw size={16} />
          Refresh
        </Button>
      }
    >
      {failed ? (
        <Panel>
          <Empty
            icon={Database}
            title="Model report unavailable"
            description="Check that the analysis service is running and supports model reports."
          >
            <Button onClick={() => retry((i) => i + 1)}>Retry</Button>
          </Empty>
        </Panel>
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <div className="between">
            <h2 className="section-title row">
              <Activity size={18} />
              Analysis service
            </h2>
            <Badge tone="success">Online · API {data.version}</Badge>
          </div>
          <Notice tone="info">
            These are binary classifier results on held-out groups. They exclude contextual rules
            and do not estimate performance on live traffic.
          </Notice>
          <Panel className="divided">
            {data.models.map((m) => (
              <Model model={m} key={m.kind} />
            ))}
          </Panel>
          <section className="stack">
            <h2>Reading the results</h2>
            <p>
              Precision measures how many flagged examples were phishing. Recall measures how many
              phishing examples the model caught. F1 balances the two.
            </p>
            <p>
              The URL model uses normalized hostnames from the original collection and the{" "}
              <a
                className="model-source"
                href="https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset"
                target="_blank"
                rel="noreferrer"
              >
                PhiUSIIL dataset <ExternalLink size={14} />
              </a>
              . Related domains are evaluated together. Optional page checks use separate rules and
              are excluded from these metrics.
            </p>
            <p>
              The email and document models include synthetic variations of 40 paired scenarios.
              Each scenario stays in one split. Limited wording and language coverage can produce
              false alarms and missed threats.
            </p>
          </section>
        </>
      )}
    </Page>
  );
}
