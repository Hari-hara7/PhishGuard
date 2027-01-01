import assert from "node:assert/strict";
import test from "node:test";
import { analyze, classify, domain, parseResult, validUrl } from "../lib/scan.ts";
import {
  defaults,
  devicePreferences,
  preferences,
  readCloudPreferences,
} from "../lib/preferences.ts";

test("page inspection is opt-in and never labels an incomplete check safe", async (t) => {
  const calls = [];
  const page = {
    status: "checked",
    note: "Static HTML only",
    forms: 1,
    sensitive_fields: 1,
    links: 2,
  };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, JSON.parse(options.body)]);
    return Response.json({ prediction: "Legit", page: url.endsWith("/page/") ? page : undefined });
  });
  const input = { kind: "link", url: "https://example.org" };
  const signal = new AbortController().signal;
  await analyze(input, signal);
  const result = await analyze({ ...input, inspectPage: true }, signal);
  assert(calls[0][0].endsWith("/scan/link/"));
  assert(calls[1][0].endsWith("/scan/link/page/"));
  assert.deepEqual(calls[1][1], { url: input.url });
  assert.deepEqual(result.page, page);
  await analyze({...input,renderJavaScript:true},signal);
  assert(calls[2][0].endsWith("/scan/link/"));
  assert.deepEqual(calls[2][1],{url:input.url});
  await analyze({...input,inspectPage:true,renderJavaScript:true},signal);
  assert.deepEqual(calls[3][1],{url:input.url,render_javascript:true});
  const rendered = {...page,rendering:"javascript",script_files:2};
  assert.deepEqual(parseResult({prediction:"Legit",page:rendered}).page,rendered);
  for (const status of ["limited", "unavailable", "unknown"]) {
    assert.equal(
      parseResult({ prediction: "Legit", page: { ...page, status } }).status,
      "inconclusive",
    );
  }
  assert.equal(
    parseResult({ prediction: "Legit", page: { ...page, links: -1 } }).status,
    "inconclusive",
  );
});

test("only recognized benign model labels can produce a safe result", () => {
  for (const label of ["Safe", "Legit", "Legitimate"]) assert.equal(classify(label), "safe");
  for (const label of ["Phishing", "Phishing/Fake", "Fake"])
    assert.equal(classify(label), "malicious");
  assert.equal(classify("Legitimate", "HIGH"), "suspicious");
  assert.equal(classify("Unknown"), "inconclusive");
  assert.equal(classify("Analysis failed"), "failed");
});
test("rejects failed and malformed responses even when they contain a verdict", () => {
  for (const response of [
    null,
    {},
    { prediction: "Safe", error: "unavailable" },
    { prediction: "Legit", success: false },
    { prediction: "Safe", status: "failed" },
  ]) {
    const result = parseResult(response);
    assert.equal(result.status, "failed");
    assert.equal(result.confidence, undefined);
  }
});
test("confidence comes only from the API and supports both scales", () => {
  for (const [input, expected] of [
    [0, 0],
    [1, 1],
    [0.91, 0.91],
    [91, 0.91],
    [undefined, undefined],
    [-1, undefined],
    [150, undefined],
  ]) {
    assert.equal(parseResult({ prediction: "Fake", confidence: input }).confidence, expected);
  }
});
test("validates web links and sender domains", () => {
  for (const url of ["example.com", "https://example.com/report?q=1", "http://127.0.0.1:8080"])
    assert.equal(validUrl(url), true);
  for (const url of [
    "not a link",
    "javascript:alert(1)",
    "data:text/plain,example.com",
    "ftp://example.com",
    "https://name:pass@example.com",
    "/example.com",
    "",
  ])
    assert.equal(validUrl(url), false);
  assert.equal(domain("Team <member@Example.org>"), "example.org");
  assert.equal(domain("example.org"), "example.org");
  assert.equal(domain("a@b@example.org"), "");
});
test("separates a model prediction from the final assessment and validates evidence", () => {
  const finding = { category: "Reply address", reason: "Reply domain differs", severity: "medium" };
  const link = { hostname: "example.org", status: "inconclusive", risk_score: 34 };
  const result = parseResult({
    prediction: "Suspicious",
    model_prediction: "Legit",
    status: "suspicious",
    confidence: 0.91,
    findings: [null, finding, { ...finding, severity: "invalid" }],
    links: [link, { ...link, risk_score: 110 }, { ...link, status: "constructor" }],
    limitations: [null, "Attachment names only"],
  });
  assert.equal(result.status, "suspicious");
  assert.equal(result.model_prediction, "Legit");
  assert.deepEqual(result.findings, [finding]);
  assert.deepEqual(result.links, [link]);
  assert.deepEqual(result.limitations, ["Attachment names only"]);
  assert.equal(parseResult({ prediction: "Phishing", status: "safe" }).status, "malicious");
  assert.equal(parseResult({ prediction: "Legit", status: "inconclusive" }).status, "inconclusive");
  assert.equal(validUrl("example.org/" + "a".repeat(4096)), false);
});

test("mail exports use multipart and reject unexpected server error details", async (t) => {
  const file = new File(["test message"], "sample.eml", { type: "message/rfc822" });
  let captured;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    captured = { url, options };
    return Response.json({ detail: "Internal details" }, { status: 500 });
  });
  const result = await analyze({ kind: "email", file }, new AbortController().signal);
  assert(captured.url.endsWith("/scan/email/file/"));
  assert.equal(captured.options.body.get("file").name, file.name);
  assert.equal(captured.options.cache, "no-store");
  assert.equal(result.status, "failed");
  assert(!result.error.includes("Internal details"));
});

test("applies old settings and rejects malformed preference imports", () => {
  assert.equal(preferences({ privacy: { saveHistory: false } }, true).privacy.saveHistory, false);
  assert.throws(() => preferences({ privacy: { saveHistory: "yes" } }, true));
  assert.throws(() => preferences({}, true));
});

test("settings prefer the dedicated document and preserve privacy choices", async () => {
  const state = await readCloudPreferences(
    async () => ({ privacy: { saveHistory: false, anonymousMode: true } }),
    async () => assert.fail("No account read needed"),
  );
  assert.equal(state.source, "settings");
  assert.equal(state.prefs.privacy.saveHistory, false);
  assert.equal(state.prefs.privacy.anonymousMode, true);
});

const denied = async () => {
  throw Object.assign(new Error("Access denied"), { code: "permission-denied" });
};
test("older owner rules can save preferences and restore them after a rules upgrade", async () => {
  const account = async () => ({
    appearance: { compactMode: true },
    privacy: { saveHistory: false },
  });
  const legacy = await readCloudPreferences(denied, account);
  assert.equal(legacy.source, "account");
  assert.equal(legacy.prefs.privacy.saveHistory, false);
  const restored = await readCloudPreferences(async () => undefined, account);
  assert.equal(restored.source, "settings");
  assert.deepEqual(restored.prefs, legacy.prefs);
  const firstLogin = await readCloudPreferences(async () => undefined, denied);
  assert.deepEqual(firstLogin, { source: "settings", prefs: defaults });
});

test("cloud failures never silently enable history or switch paths on network errors", async () => {
  await assert.rejects(readCloudPreferences(denied, denied), /Access denied/);
  await assert.rejects(
    readCloudPreferences(
      async () => {
        throw Error("Offline");
      },
      async () => defaults,
    ),
    /Offline/,
  );
  assert.equal(devicePreferences().privacy.saveHistory, false);
  const privateMode = preferences({ privacy: { anonymousMode: true } });
  assert.equal(devicePreferences(privateMode).privacy.anonymousMode, true);
  assert.equal(devicePreferences(defaults).scanning.cloudSync, false);
  assert.equal(defaults.scanning.cloudSync, true);
});
