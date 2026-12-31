"use client";
import { useEffect, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { CheckCircle2, Send } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { categories } from "@/lib/collections";
import { address, takeParams, validUrl } from "@/lib/scan";
import { useAccount, SignIn } from "@/components/layout/Account";
import { Page, Panel } from "@/components/ui/page";
import { Input, Select, TextArea, Empty, Notice } from "@/components/ui/controls";
import { Button } from "@/components/ui/button";
const blank = { url: "", scamType: "", description: "", email: "", proofUrl: "" };
export default function Report() {
  const { user } = useAccount();
  const [form, set] = useState(blank),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false);
  useEffect(() => {
    const url = takeParams().get("url");
    if (url) set({ ...blank, url });
  }, []);
  function field(key: keyof typeof form) {
    return {
      value: form[key],
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
      ) => {
        set({ ...form, [key]: e.target.value });
        setError("");
      },
    };
  }
  async function submit() {
    if (!user || busy || sent) return;
    if (!validUrl(form.url)) return setError("Enter a valid website address.");
    if (form.description.trim().length < 10)
      return setError("Describe what happened in at least 10 characters.");
    if (form.proofUrl.trim() && !validUrl(form.proofUrl))
      return setError("Enter a valid evidence link or leave it blank.");
    setBusy(true);
    try {
      await addDoc(collection(db, "reports"), {
        url: address(form.url),
        scamType: form.scamType,
        description: form.description.trim(),
        reporterEmail: form.email.trim() || user.email,
        proofUrl: form.proofUrl.trim() ? address(form.proofUrl) : null,
        uid: user.uid,
        createdAt: serverTimestamp(),
        status: "pending",
      });
      setSent(true);
      set(blank);
    } catch {
      setError("Could not submit your report. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      narrow
      title="Report a scam"
      subtitle="Share a suspicious website with the PhishGuard community."
    >
      <Panel className="pad">
        {sent ? (
          <Empty
            icon={CheckCircle2}
            title="Report submitted"
            description="Your report is pending review."
          >
            <div className="actions">
              <Button onClick={() => setSent(false)}>Report another site</Button>
              <Button variant="primary" asChild>
                <Link href="/dashboard">View dashboard</Link>
              </Button>
            </div>
          </Empty>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <fieldset disabled={busy} className="stack">
              <label className="field">
                Suspicious URL
                <Input
                  {...field("url")}
                  placeholder="https://example.com"
                  inputMode="url"
                  required
                  autoComplete="off"
                />
              </label>
              <label className="field">
                Scam type
                <Select label="Scam type" {...field("scamType")} required>
                  <option value="">Choose a category</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </label>
              <label className="field">
                What happened?
                <TextArea
                  {...field("description")}
                  required
                  minLength={10}
                  maxLength={5000}
                  placeholder="Describe the request or behavior you noticed."
                />
              </label>
              <div className="two">
                <label className="field">
                  Evidence URL (optional)
                  <Input
                    inputMode="url"
                    {...field("proofUrl")}
                    placeholder="Link to a screenshot"
                  />
                </label>
                <label className="field">
                  Contact email (optional)
                  <Input
                    type="email"
                    placeholder={user?.email || "name@example.com"}
                    {...field("email")}
                  />
                </label>
              </div>
              <Notice tone="info">
                Signed-in members can view reports, including the contact email. Your account email
                is used if you leave it blank. Remove private details and access tokens from links.
              </Notice>
              {error && <Notice>{error}</Notice>}
              {user ? (
                <Button variant="primary" className="self-end" busy={busy} type="submit">
                  <Send size={16} />
                  {busy ? "Submitting…" : "Submit report"}
                </Button>
              ) : (
                <div className="between">
                  <small>Sign in to submit. Your draft will stay here.</small>
                  <SignIn full />
                </div>
              )}
            </fieldset>
          </form>
        )}
      </Panel>
    </Page>
  );
}
