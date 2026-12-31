"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Clipboard,
  Download,
  FileUp,
  ListChecks,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Page, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Select, TextArea, Notice, Empty, Choice, Modal, Badge } from "@/components/ui/controls";
import { ScanResult, StatusBadge } from "@/components/scanners/Result";
import { paste } from "@/components/LinkScanForm";
import { useAccount } from "@/components/layout/Account";
import { download } from "@/lib/collections";
import { record } from "@/lib/history";
import { apiUrl, maxBatch, parseResult, statusLabels, type Result } from "@/lib/scan";

type Row = { url: string; number: number; result: Result };
function exportCsv(rows: Row[]) {
  // Exclude path, credentials, query and fragment from downloaded reports.
  const fields = [
    ["Row", "Domain", "Result", "Risk score", "Risk level", "Model version"],
    ...rows.map(({ result: r, number }) => [
      String(number),
      r.hostname || "",
      statusLabels[r.status],
      String(r.risk_score ?? ""),
      r.risk_level || "",
      r.model_version || "",
    ]),
  ];
  const csv = fields
    .map((row) =>
      row
        .map(
          (cell) => '"' + (/^[\s]*[=+@-]/.test(cell) ? "'" : "") + cell.replaceAll('"', '""') + '"',
        )
        .join(","),
    )
    .join("\r\n");
  download("phishguard-batch.csv", csv, "text/csv;charset=utf-8");
}

export default function Batch() {
  const { user, prefs, loading, prefsError } = useAccount();
  const [text, setText] = useState(""),
    [rows, setRows] = useState<Row[]>([]),
    [filter, setFilter] = useState("");
  const [selected, select] = useState<Row>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [save, setSave] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  const lines = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unique = [...new Set(lines)];
  const canSave =
    !loading && !prefsError && prefs.privacy.saveHistory && !prefs.privacy.anonymousMode;
  const filtered = rows.filter((row) => !filter || filter === row.result.status);
  const failed = rows.filter((row) => row.result.status === "failed");
  function edit(s: string) {
    setText(s);
    setError("");
    setRows([]);
    setFilter("");
  }
  async function submit(urls: string[]) {
    if (!urls.length || urls.length > maxBatch || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(apiUrl("/scan/link/batch/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls }),
        signal: controller.signal,
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw Error();
      const data: unknown = await response.json();
      if (!Array.isArray(data) || data.length !== urls.length) throw Error();
      const completed = urls.map((url, index): Row => {
        const item = data[index];
        if (item?.index !== index) throw Error();
        return {
          url,
          number: unique.indexOf(url) + 1,
          result: item.error
            ? { status: "failed", error: "Review the URL format and remove any credentials." }
            : parseResult(item.result),
        };
      });
      if (request.current !== controller) return;
      const updated = new Map(completed.map((row) => [row.url, row]));
      setRows(rows.length ? rows.map((row) => updated.get(row.url) || row) : completed);
      setFilter("");
      if (save && canSave)
        for (const { url, result } of completed) {
          if (result.status !== "failed")
            void record({ kind: "link", url }, result, prefs, user?.uid);
        }
    } catch {
      if (request.current === controller)
        setError(
          "Batch analysis failed. Your input is unchanged. Check the service and try again.",
        );
    } finally {
      clearTimeout(timer);
      request.current = null;
      setBusy(false);
    }
  }
  const invalid = unique.length > maxBatch || unique.some((s) => s.length > 4096);
  return (
    <Page
      narrow
      title="Batch URL scan"
      subtitle="Check a list of web addresses without visiting any of the sites."
    >
      <Panel className="pad">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(unique);
          }}
        >
          <fieldset className="stack" disabled={busy}>
            <div className="between">
              <label className="font-medium" htmlFor="batch-urls">
                One URL per line
              </label>
              <div className="actions">
                <input
                  type="file"
                  hidden
                  accept=".txt,text/plain"
                  ref={input}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (!file.name.toLowerCase().endsWith(".txt") || file.size > 128 * 1024) {
                      setError("Choose a TXT file of up to 128 KB.");
                      return;
                    }
                    try {
                      const value = await file.text();
                      if (!value.trim() || value.includes("\0")) throw Error();
                      edit(value);
                    } catch {
                      setError("Choose a readable, non-empty TXT file.");
                    }
                  }}
                />
                <Button size="sm" variant="ghost" onClick={() => input.current?.click()}>
                  <FileUp size={16} />
                  Import TXT
                </Button>
                <Button size="sm" variant="ghost" onClick={() => paste(edit)}>
                  <Clipboard size={16} />
                  Paste
                </Button>
                {text && (
                  <Button size="sm" variant="ghost" onClick={() => edit("")}>
                    <Trash2 size={16} />
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <TextArea
              className="mono"
              rows={7}
              id="batch-urls"
              spellCheck={false}
              autoComplete="off"
              placeholder={"https://example.org\nhttps://example.com"}
              value={text}
              onChange={(e) => edit(e.target.value)}
              aria-invalid={invalid}
              aria-describedby="batch-count"
            />
            <div className="between small" id="batch-count" aria-live="polite">
              <span data-tone={invalid ? "error" : undefined}>
                {unique.length} / {maxBatch} unique URLs
                {unique.length !== lines.length
                  ? " · " +
                    (lines.length - unique.length) +
                    (lines.length - unique.length === 1
                      ? " duplicate skipped"
                      : " duplicates skipped")
                  : ""}
              </span>
              <span>Remove private tokens before scanning.</span>
            </div>
            {invalid && <Notice>Use up to {maxBatch} URLs of 4,096 characters each.</Notice>}
            <div className="between">
              {canSave ? (
                <Choice
                  kind="checkbox"
                  label="Save results to scan history"
                  checked={save}
                  onChange={() => setSave(!save)}
                />
              ) : (
                <small>Batch history is off.</small>
              )}
              <Button
                variant="primary"
                type="submit"
                disabled={!unique.length || invalid}
                busy={busy}
              >
                {busy
                  ? "Scanning…"
                  : error
                    ? "Try again"
                    : rows.length
                      ? "Rescan list"
                      : "Scan URLs"}
                <ArrowRight size={16} />
              </Button>
            </div>
            {canSave && save && (
              <small>
                Local history holds the last ten results. Synced accounts keep each completed URL.
              </small>
            )}
          </fieldset>
        </form>
        {error && (
          <div className="mt-4">
            <Notice>{error}</Notice>
          </div>
        )}
      </Panel>
      {!!rows.length && (
        <section className="stack" aria-label="Batch results">
          <div className="between">
            <h2 aria-live="polite">
              {rows.length - failed.length} of {rows.length} analyzed
            </h2>
            <div className="actions">
              {!!failed.length && (
                <Button size="sm" disabled={busy} onClick={() => submit(failed.map((r) => r.url))}>
                  <RotateCcw size={16} />
                  Retry failed
                </Button>
              )}
              <Button
                size="sm"
                disabled={!filtered.length || busy}
                onClick={() => exportCsv(filtered)}
              >
                <Download size={16} />
                Export CSV
              </Button>
            </div>
          </div>
          <div className="between">
            <div className="actions">
              {Object.entries(statusLabels).map(([status, label]) => {
                const count = rows.filter((r) => r.result.status === status).length;
                return count ? (
                  <Badge key={status} tone={status}>
                    {count} {label}
                  </Badge>
                ) : null;
              })}
            </div>
            <Select
              label="Filter results"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All results</option>
              {Object.entries(statusLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <Panel className="divided">
            {filtered.length ? (
              filtered.map((row) => (
                <div className="between batch-row" key={row.url}>
                  <div className="grow basis-48">
                    <div className="mono">{row.url}</div>
                    <small>
                      {row.result.error || row.result.findings?.[0]?.reason || row.result.verdict}
                    </small>
                  </div>
                  <div className="actions">
                    <StatusBadge status={row.result.status} />
                    <Button size="sm" onClick={() => select(row)}>
                      Details
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <Empty icon={ListChecks} title="No matching results" />
            )}
          </Panel>
          <small>
            CSV files contain domains and results only. Paths, queries and fragments are excluded.
          </small>
          <Modal
            title="Scan details"
            open={!!selected}
            onOpenChange={(v) => {
              if (!v) select(undefined);
            }}
            kind="wide"
          >
            {selected && <ScanResult result={selected.result} label={selected.url} />}
          </Modal>
        </section>
      )}
    </Page>
  );
}
