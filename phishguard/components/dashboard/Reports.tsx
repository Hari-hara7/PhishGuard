"use client";
import { useState } from "react";
import { Download, FileText, ArrowUpDown } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import { toast } from "sonner";
import { db } from "@/lib/firebase";
import { download, useCollection } from "@/lib/collections";
import { millis } from "@/lib/history";
import { Button } from "@/components/ui/button";
import { ConfirmedDate } from "@/components/ui/date";
import {
  Badge,
  Select,
  SearchField,
  Loading,
  Empty,
  usePages,
  Modal,
  CopyButton,
  Notice,
} from "@/components/ui/controls";
import { Panel } from "@/components/ui/page";
import { Activity, Breakdown } from "./Charts";

interface Report {
  id: string;
  url: string;
  scamType?: string;
  reporterEmail?: string;
  description?: string;
  imageUrl?: string;
  proofUrl?: string;
  createdAt: unknown;
  status?: string;
}
function exportReports(rows: Report[]) {
  const escape = (cell?: string) => {
    const s = String(cell || "");
    return '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  };
  const csv = [
    [
      "ID",
      "URL",
      "Reporter email",
      "Scam type",
      "Description",
      "Evidence URL",
      "Date reported",
      "Status",
    ],
    ...rows.map((r) => [
      r.id,
      r.url,
      r.reporterEmail,
      r.scamType,
      r.description,
      r.proofUrl || r.imageUrl,
      millis(r.createdAt) ? new Date(millis(r.createdAt)).toISOString() : "",
      r.status || "pending",
    ]),
  ]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
  download("phishguard-reports.csv", csv, "text/csv;charset=utf-8");
}
function State({ value = "pending" }: { value?: string }) {
  return (
    <Badge tone={value === "pending" ? "warning" : value === "reviewed" ? "success" : undefined}>
      {value}
    </Badge>
  );
}
export default function Reports({ admin = false }: { admin?: boolean }) {
  const { data, loading, failed, retry } = useCollection<Report>("reports", "createdAt");
  const [term, search] = useState(""),
    [category, filter] = useState(""),
    [status, select] = useState(""),
    [order, sort] = useState("Newest");
  const [selected, open] = useState<Report>(),
    [busy, setBusy] = useState(false);
  const types = Array.from(new Set(data.map((r) => r.scamType || "Other")));
  const results = data.filter(
    (r) =>
      (!category || (r.scamType || "Other") === category) &&
      (!status || (r.status || "pending") === status) &&
      [r.url, r.reporterEmail, r.description, r.scamType]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  if (order === "Oldest") results.reverse();
  if (order === "URL") results.sort((a, b) => String(a.url).localeCompare(String(b.url)));
  const { rows, pagination, reset } = usePages(results);
  if (loading) return <Loading />;
  if (failed)
    return (
      <Empty title="Couldn’t load reports" description="Check your connection and account access.">
        <Button onClick={retry}>Retry</Button>
      </Empty>
    );
  async function review(status: string) {
    if (!selected || busy) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "reports", selected.id), { status });
      open(undefined);
      toast.success("Report updated");
    } catch {
      toast.error("Couldn’t update this report. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <div className="between">
        <h2>Community reports ({results.length})</h2>
        <Button size="sm" disabled={!results.length} onClick={() => exportReports(results)}>
          <Download size={16} />
          Export CSV
        </Button>
      </div>
      {!!data.length && (
        <div className="filters" onChange={reset}>
          <SearchField label="Search URL, email or description" value={term} onChange={search} />
          <Select label="Category" value={category} onChange={(e) => filter(e.target.value)}>
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <Select label="Report status" value={status} onChange={(e) => select(e.target.value)}>
            <option value="">All statuses</option>
            {["pending", "reviewed", "dismissed"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <Select label="Sort by" value={order} onChange={(e) => sort(e.target.value)}>
            <option>Newest</option>
            <option>Oldest</option>
            <option>URL</option>
          </Select>
        </div>
      )}
      {!results.length ? (
        <Empty
          icon={FileText}
          title={data.length ? "No matching reports" : "No reports yet"}
          description={
            data.length
              ? "Adjust the filters or try another search."
              : "New submissions will appear here."
          }
        />
      ) : (
        <>
          {!admin && (
            <Panel className="two pad">
              <Activity times={results.map((r) => millis(r.createdAt))} />
              <Breakdown
                counts={Object.fromEntries(
                  types
                    .map((t) => [t, results.filter((r) => (r.scamType || "Other") === t).length])
                    .filter(([, n]) => n),
                )}
              />
            </Panel>
          )}
          <Panel className="table-panel">
            <table>
              <caption className="sr-only">Reported websites</caption>
              <thead>
                <tr>
                  <th>URL</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Reported</span>
                    <button
                      className="row"
                      onClick={() => {
                        reset();
                        sort(order === "Newest" ? "Oldest" : "Newest");
                      }}
                    >
                      Reported
                      <ArrowUpDown size={14} />
                    </button>
                  </th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.url}</td>
                    <td>{r.scamType || "Other"}</td>
                    <td>
                      <State value={r.status} />
                    </td>
                    <td>
                      <ConfirmedDate value={millis(r.createdAt)} />
                    </td>
                    <td>
                      <Button size="sm" onClick={() => open(r)}>
                        {admin ? "Review" : "View"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination}
          </Panel>
        </>
      )}
      <Modal
        title="Report details"
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) open(undefined);
        }}
      >
        {selected && (
          <div className="stack">
            <div className="between">
              <State value={selected.status} />
              <CopyButton value={selected.url} label="Copy URL" />
            </div>
            <code>{selected.url}</code>
            <h3>{selected.scamType || "Other"}</h3>
            <p className="prose">{selected.description}</p>
            {(selected.proofUrl || selected.imageUrl) && (
              <div>
                Evidence<div className="mono">{selected.proofUrl || selected.imageUrl}</div>
              </div>
            )}
            <small>
              {selected.reporterEmail || "Anonymous"} ·{" "}
              <ConfirmedDate value={millis(selected.createdAt)} />
            </small>
            {admin && (
              <>
                <Notice tone="info">
                  Review changes the report status only. Use the blocklist form to block a domain.
                </Notice>
                <div className="actions">
                  {["reviewed", "pending", "dismissed"]
                    .filter((s) => s !== (selected.status || "pending"))
                    .map((s) => (
                      <Button disabled={busy} key={s} onClick={() => review(s)}>
                        Mark {s}
                      </Button>
                    ))}
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
