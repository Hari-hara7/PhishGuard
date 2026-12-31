import assert from "node:assert/strict";
import test from "node:test";
import { analyze, classify, domain, parseResult, validUrl } from "../lib/scan.ts";
import { preferences } from "../lib/preferences.ts";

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
