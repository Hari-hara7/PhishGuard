"use client";
import { useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Page, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/controls";
import { EmailFields, blankEmail } from "@/components/EmailScanForm";
import { UrlField } from "@/components/LinkScanForm";
import { Upload } from "@/components/DocumentScanForm";
import { ScanResult } from "@/components/scanners/Result";
import { inspect } from "@/lib/local-checks";
import { domain, type Result, validUrl } from "@/lib/scan";

export default function Combined() {
  const [mode, setMode] = useState("Quick");
  const [value, setValue] = useState(blankEmail),
    [url, setUrl] = useState(""),
    [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState(""),
    [reading, setReading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<{ label: string; result: Result }[]>([]);
  const request = useRef(0);
  const quick = mode === "Quick";
  async function load(f: File | null) {
    const id = ++request.current;
    setError("");
    setResult(null);
    setValue(blankEmail);
    setFile(f);
    if (!f) return;
    setReading(true);
    try {
      const text = await f.text();
      if (id !== request.current) return;
      if (text.includes("\0")) throw Error();
      const from = text.match(/^From:\s*(.+)$/im)?.[1] || "";
      const subject = text.match(/^Subject:\s*(.+)$/im)?.[1] || "";
      const body =
        text.match(/^Body:\s*([\s\S]+)/im)?.[1] ||
        text
          .split(/\r?\n\r?\n/)
          .slice(1)
          .join("\n\n") ||
        text;
      setValue({ sender: from.match(/<([^<>]+)>/)?.[1] || from, subject, body });
    } catch {
      setError(
        "This file isn’t plain text. Export it as a text email or paste the message in Detailed.",
      );
    } finally {
      setReading(false);
    }
  }
  const host = domain(value.sender),
    label = host + (url ? " · " + url : "");
  return (
    <Page
      narrow
      title="Combined scan"
      subtitle="Check sender and URL patterns together. These rules run locally in your browser."
    >
      <Panel className="pad">
        <Tabs.Root
          value={mode}
          onValueChange={(m) => {
            setMode(m);
            setResult(null);
            setError("");
          }}
        >
          <Tabs.List className="tabs mb-5 border-b" aria-label="Analysis mode">
            {["Quick", "Detailed", "Import"].map((m) => (
              <Tabs.Trigger className="tab" key={m} value={m}>
                {m}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Tabs.Content value={mode}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const sender =
                  (value.sender.includes("@") ? value.sender.split("@")[0] : "") + "@" + host;
                const result = inspect(
                  sender,
                  url.trim(),
                  quick ? "" : value.subject,
                  quick ? "" : value.body,
                );
                setResult(result);
                setHistory([{ label, result }, ...history.slice(0, 4)]);
              }}
            >
              <fieldset disabled={reading} className="stack">
                {mode === "Import" && (
                  <>
                    <Upload file={file} change={load} email disabled={reading} />
                    <small>Plain-text email exports only. Review the extracted text below.</small>
                  </>
                )}
                {error && <Notice>{error}</Notice>}
                <EmailFields
                  quick={quick}
                  detailed
                  value={value}
                  change={(v) => {
                    setValue(v);
                    setResult(null);
                  }}
                />
                <UrlField
                  value={url}
                  required={quick}
                  change={(v) => {
                    setUrl(v);
                    setResult(null);
                  }}
                />
                <Button
                  type="submit"
                  variant="primary"
                  busy={reading}
                  disabled={
                    !host || (!quick && !value.body.trim()) || ((quick || !!url) && !validUrl(url))
                  }
                >
                  {reading ? "Reading email…" : "Run local checks"}
                </Button>
              </fieldset>
            </form>
          </Tabs.Content>
        </Tabs.Root>
        {result && <ScanResult label={"Local review · " + label} result={result} />}
      </Panel>
      {!!history.length && (
        <details className="panel pad">
          <summary>Session history ({history.length})</summary>
          {history.map((entry, i) => (
            <ScanResult key={i} {...entry} />
          ))}
        </details>
      )}
    </Page>
  );
}
