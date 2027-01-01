"use client";
import Link from "next/link";
import * as Tabs from "@radix-ui/react-tabs";
import {
  ArrowRight,
  ListChecks,
  FileUp,
  TextCursorInput,
  Link2,
  Mail,
  FileText,
  History,
  LockKeyhole,
  CircleHelp,
  RotateCcw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAccount } from "@/components/layout/Account";
import { Button } from "@/components/ui/button";
import { Choice, Modal, Notice, Confirm } from "@/components/ui/controls";
import { UrlField } from "@/components/LinkScanForm";
import { EmailFields, blankEmail } from "@/components/EmailScanForm";
import { Upload } from "@/components/DocumentScanForm";
import {
  analyze,
  type Kind,
  type Result,
  type RequestData,
  address,
  domain,
  names,
  takeParams,
  validUrl,
  maxEmail,
} from "@/lib/scan";
import { record } from "@/lib/history";
import { ScanResult } from "./Result";
import { HistoryList } from "./History";

const icons = { link: Link2, email: Mail, doc: FileText };
const kinds = Object.keys(icons) as Kind[];
export default function Scanner({
  initial = "link",
  fixed = false,
}: {
  initial?: Kind;
  fixed?: boolean;
}) {
  const [kind, select] = useState(initial),
    [url, setUrl] = useState(""),
    [email, setEmail] = useState(blankEmail),
    [file, setFile] = useState<File | null>(null);
  const [fileMode, setFileMode] = useState(false),
    [eml, setEml] = useState<File | null>(null);
  const [inspectPage, setInspectPage] = useState(false);
  const [renderJavaScript, setRenderJavaScript] = useState(true);
  const [result, setResult] = useState<Result | null>(null),
    [busy, setBusy] = useState(false),
    [auto, setAuto] = useState(false);
  const [history, showHistory] = useState(false),
    [help, showHelp] = useState(false);
  const { user, prefs, loading, deviceOnly, authenticate } = useAccount();
  const controller = useRef<AbortController | null>(null),
    form = useRef<HTMLFormElement>(null);
  const sender = domain(email.sender);
  const valid =
    kind === "link"
      ? validUrl(url)
      : kind === "email"
        ? fileMode
          ? !!eml
          : !!sender && !!email.body.trim() && email.body.length <= maxEmail
        : !!file;
  const label =
    kind === "link"
      ? url.trim()
      : kind === "email"
        ? fileMode
          ? eml?.name || ""
          : sender
        : file?.name || "";
  useEffect(() => {
    if (!fixed) return;
    const params = takeParams();
    if (initial === "link" && params.has("url")) setUrl(params.get("url") || "");
    if (initial === "email" && params.has("body")) {
      const subject = params.get("subject");
      setEmail({
        sender: params.get("sender") || "",
        subject: "",
        body: (subject ? "Subject: " + subject + "\n\n" : "") + (params.get("body") || ""),
      });
      setAuto(params.get("autoScan") === "true");
    }
  }, [fixed, initial]);
  useEffect(() => {
    if (auto && !loading) {
      setAuto(false);
      if (valid) form.current?.requestSubmit();
    }
  }, [auto, loading, valid]);
  useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = null;
    },
    [],
  );
  function edit() {
    setAuto(false);
    setResult(null);
  }
  async function submit() {
    if (!valid || controller.current) return;
    const data: RequestData =
      kind === "link"
        ? { kind, url: label, inspectPage, renderJavaScript }
        : kind === "email"
          ? fileMode
            ? { kind, file: eml! }
            : { kind, sender_domain: sender, text_content: email.body.trim() }
          : { kind, file: file! };
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setResult(null);
    const timer = setTimeout(() => request.abort(), 60000);
    try {
      const assessment = await analyze(data, request.signal);
      if (controller.current !== request) return;
      setResult(assessment);
      if (assessment.status !== "failed") {
        if (!loading) void record(data, assessment, prefs, user?.uid);
        else toast.info("Scan complete. History is unavailable until settings load.");
        if (["malicious", "suspicious"].includes(assessment.status)) {
          if (prefs.notifications.threatDetected)
            toast.warning("Review the warning in your scan result.");
        } else if (prefs.notifications.scanComplete) toast.success("Scan complete");
      }
    } finally {
      clearTimeout(timer);
      controller.current = null;
      setBusy(false);
    }
  }
  const submitButton = (
    <Button
      type="submit"
      variant="primary"
      className="scan-button"
      busy={busy}
      disabled={kind === "link" ? !!url && !valid : !valid}
    >
      {busy ? (
        "Scanning…"
      ) : result ? (
        <>
          <RotateCcw size={17} />
          {result.status === "failed" ? "Try again" : "Rescan"}
        </>
      ) : (
        <>
          Scan {kind === "link" ? "URL" : names[kind].toLowerCase()}
          <ArrowRight size={18} />
        </>
      )}
    </Button>
  );
  return (
    <div className="scanner panel">
      <Tabs.Root
        value={kind}
        onValueChange={(v) => {
          edit();
          setInspectPage(false);
          select(v as Kind);
        }}
        activationMode="manual"
      >
        <div className="scanner-head between">
          {fixed ? (
            <h2 className="section-title row">
              {kind === "link" ? (
                <Link2 size={20} />
              ) : kind === "email" ? (
                <Mail size={20} />
              ) : (
                <FileText size={20} />
              )}
              Scan {names[kind]}
            </h2>
          ) : (
            <Tabs.List aria-label="Scan type" className="tabs">
              {kinds.map((k) => {
                const Icon = icons[k];
                return (
                  <Tabs.Trigger
                    id={"scanner-tab-" + k}
                    className="tab"
                    key={k}
                    disabled={busy}
                    value={k}
                  >
                    <Icon size={18} />
                    {names[k]}
                  </Tabs.Trigger>
                );
              })}
            </Tabs.List>
          )}
          <Modal
            open={history}
            onOpenChange={showHistory}
            title={names[kind] + " scan history"}
            kind="wide"
            trigger={
              <Button
                variant="ghost"
                size="sm"
                className="history-trigger"
                aria-label="Scan history"
                disabled={busy}
              >
                <History size={17} />
                <span>History</span>
              </Button>
            }
          >
            <HistoryList
              kind={kind}
              restore={(entry) => {
                if (entry.kind === "link") {
                  setInspectPage(false);
                  setUrl(entry.label);
                } else {
                  setFileMode(false);
                  setEmail({ ...email, sender: entry.label });
                }
                edit();
                showHistory(false);
              }}
            />
            {!user && kind === "link" && (
              <Button size="sm" className="mt-4" onClick={() => authenticate("anonymous")}>
                Sign in anonymously
              </Button>
            )}
          </Modal>
        </div>
        <Tabs.Content
          value={kind}
          aria-labelledby={fixed ? undefined : "scanner-tab-" + kind}
          className="scanner-body"
          role={fixed ? "group" : "tabpanel"}
          aria-label={names[kind] + " scanner"}
        >
          <form
            ref={form}
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <fieldset className="stack" disabled={busy}>
              {kind === "link" ? (
                <>
                  <div className="url-line">
                    <UrlField
                      value={url}
                      change={(v) => {
                        edit();
                        setUrl(v);
                        if (!v) setInspectPage(false);
                      }}
                    />
                    {submitButton}
                  </div>
                  <div className="page-inspection">
                    <Choice
                      label="Check website content"
                      note={
                        inspectPage
                          ? "The site can log the visit. Requests omit cookies, queries and fragments. Avoid private or one-time links."
                          : "Optional check for misleading links and suspicious forms."
                      }
                      checked={inspectPage}
                      onChange={(event) => {
                        edit();
                        setInspectPage(event.target.checked);
                      }}
                    />
                      {inspectPage && <Choice
                        label="Render JavaScript"
                        note="Load scripts from this site and check the forms and links they create in an isolated browser."
                        checked={renderJavaScript}
                        onChange={event=>{edit();setRenderJavaScript(event.target.checked)}}
                      />}
                  </div>
                </>
              ) : kind === "email" ? (
                <>
                  <div className="actions">
                    <Button
                      size="sm"
                      aria-pressed={!fileMode}
                      onClick={() => {
                        if (fileMode) {
                          edit();
                          setFileMode(false);
                        }
                      }}
                    >
                      <TextCursorInput size={16} />
                      Paste text
                    </Button>
                    <Button
                      size="sm"
                      aria-pressed={fileMode}
                      onClick={() => {
                        if (!fileMode) {
                          edit();
                          setFileMode(true);
                        }
                      }}
                    >
                      <FileUp size={16} />
                      Upload .eml
                    </Button>
                  </div>
                  {fileMode ? (
                    <>
                      <Upload
                        disabled={busy}
                        eml
                        file={eml}
                        change={(v) => {
                          edit();
                          setEml(v);
                        }}
                      />
                      <small>
                        Checks sender, reply address, message text and links. The entire export goes
                        to the scanner. Attachment contents are excluded from analysis.
                      </small>
                    </>
                  ) : (
                    <EmailFields
                      value={email}
                      change={(v) => {
                        edit();
                        setEmail(v);
                      }}
                    />
                  )}
                </>
              ) : (
                <Upload
                  disabled={busy}
                  file={file}
                  change={(v) => {
                    edit();
                    setFile(v);
                  }}
                />
              )}
              <div className="between scanner-meta">
                <small className="row">
                  <LockKeyhole size={15} />
                  {kind === "link"
                    ? "Remove private details from links."
                    : kind === "email"
                      ? fileMode
                        ? "Only upload mail you can share."
                        : "Remove sensitive details before scanning."
                      : "Only upload files you can share."}
                </small>
                {kind === "link" ? (
                  <div className="actions gap-2">
                    <Button asChild variant="ghost" size="sm">
                      <Link href="/batch">
                        <ListChecks size={16} />
                        Batch scan
                      </Link>
                    </Button>
                    <Modal
                      open={help}
                      onOpenChange={showHelp}
                      title="How scanning works"
                      trigger={
                        <Button variant="ghost" size="sm">
                          <CircleHelp size={15} />
                          How it works
                        </Button>
                      }
                    >
                      <div className="stack">
                        <p>
                          PhishGuard sends your input to the analysis service for a phishing
                          assessment. By default, URL scans analyze the address alone.
                        </p>
                        <p>
                          Website content checks inspect a public HTTPS page. JavaScript rendering
                          can also fetch up to eight scripts from the same site and run them in
                          an offline browser. PhishGuard skips redirects and form submissions.
                          The site can log these requests.
                        </p>
                        <p>
                          Email checks use the sender domain and message text. Document checks look
                          for suspicious language and links in extracted text.
                        </p>
                        <p>
                          Results can miss threats. Verify unexpected requests with the sender
                          before acting.
                        </p>
                      </div>
                    </Modal>
                  </div>
                ) : (
                  submitButton
                )}
              </div>
            </fieldset>
          </form>
          {busy && (
            <div role="status" className="small mt-4">
              {kind === "doc"
                ? "Uploading and analyzing document text…"
                : kind === "link" && inspectPage
                  ? renderJavaScript ? "Checking the page and looking for content added by JavaScript…" : "Checking the address and requesting the public page…"
                  : "Waiting for the analysis service…"}
            </div>
          )}
          {deviceOnly && (
            <div className="mt-4">
              <Notice tone="info">
                {prefs.privacy.saveHistory && !prefs.privacy.anonymousMode
                  ? "History is saved on this device only."
                  : "History is paused on this device."}{" "}
                <Link className="underline" href="/settings">
                  Manage settings
                </Link>
              </Notice>
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>
      {result && <ScanResult result={result} label={label} />}
      {result?.status === "safe" && kind === "link" && validUrl(label) && (
        <div className="actions px-6 pb-6">
          <Confirm
            title="Open this website?"
            action="Open site"
            description={
              "PhishGuard can miss threats. Only continue if you trust " +
              new URL(address(label)).hostname +
              "."
            }
            onConfirm={() => {
              window.open(address(label), "_blank", "noopener,noreferrer");
            }}
          >
            <Button size="sm">Open website</Button>
          </Confirm>
        </div>
      )}
    </div>
  );
}
