import assert from "node:assert/strict";
import test from "node:test";
import { classify, domain, parseResult, validUrl } from "../lib/scan.ts";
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
test("applies old settings and rejects malformed preference imports", () => {
  assert.equal(preferences({ privacy: { saveHistory: false } }, true).privacy.saveHistory, false);
  assert.throws(() => preferences({ privacy: { saveHistory: "yes" } }, true));
  assert.throws(() => preferences({}, true));
});
