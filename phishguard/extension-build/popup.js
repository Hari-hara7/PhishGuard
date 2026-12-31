const byId = (id) => document.getElementById(id);
const base = "http://localhost:3000/";
byId("version").textContent = "v" + chrome.runtime.getManifest().version;
byId("dashboard").onclick = () => chrome.tabs.create({ url: base + "dashboard/" });
async function setup() {
  try {
    const rules = await chrome.declarativeNetRequest.getEnabledRulesets();
    const enabled = rules.includes("ruleset_1");
    byId("status").textContent = enabled ? "Blocking rules enabled" : "Blocking rules disabled";
    byId("status").dataset.enabled = String(enabled);
    const stats = await chrome.storage.local.get(["blockedCount", "scannedCount", "lastUpdate"]);
    const details = [];
    if (Number.isFinite(stats.blockedCount)) details.push(stats.blockedCount + " blocked");
    if (Number.isFinite(stats.scannedCount)) details.push(stats.scannedCount + " scanned");
    if (stats.lastUpdate) details.push("Updated " + new Date(stats.lastUpdate).toLocaleString());
    byId("stats").textContent = details.join(" · ");
  } catch {
    byId("status").textContent = "Rule status unavailable";
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = new URL(tab.url);
    if (!["http:", "https:"].includes(url.protocol)) throw Error();
    byId("site").textContent = url.hostname;
    for (const [id, path] of [
      ["scan", "link"],
      ["report", "report"],
    ]) {
      byId(id).disabled = false;
      byId(id).onclick = () =>
        chrome.tabs.create({ url: base + path + "/#url=" + encodeURIComponent(url.href) });
    }
  } catch {
    byId("site").textContent = "Open a website to scan or report it.";
  }
}
setup();
async function updateKey(value) {
  try {
    if (value) await chrome.storage.session.set({ geminiKey: value });
    else await chrome.storage.session.remove("geminiKey");
    byId("key").value = "";
    byId("feedback").textContent = value ? "Session key saved." : "Session key removed.";
  } catch {
    byId("feedback").textContent = "Could not change the session key.";
  }
}
document.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  updateKey(byId("key").value.trim());
};
byId("clear").onclick = () => updateKey("");
