import { Download, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Page, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { CopyButton, Notice } from "@/components/ui/controls";
import manifest from "@/extension-build/manifest.json";
const steps = [
  ["Extract the ZIP", "Keep the extracted extension-build folder in a permanent location."],
  ["Open Chrome extensions", "Paste the address below in a new desktop Chrome tab."],
  ["Enable Developer mode", "Turn on Developer mode in the top right of the extensions page."],
  [
    "Load unpacked",
    "Choose Load unpacked, then select the extracted folder containing manifest.json.",
  ],
  [
    "Pin PhishGuard",
    "Use Chrome’s Extensions menu to pin PhishGuard. Open it on a website and check the rule status.",
  ],
];
export default function Install() {
  return (
    <Page
      narrow
      title="Install PhishGuard"
      subtitle="Set up the unpacked extension in Chrome on your computer."
    >
      <div className="actions">
        <Button variant="primary" asChild>
          <a href="/assets/phishguard.zip" download>
            <Download size={16} />
            Download ZIP · v{manifest.version}
          </a>
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/extension">
            <ArrowLeft size={16} />
            Extension overview
          </Link>
        </Button>
      </div>
      <Notice tone="info">
        Review access before installing. This version has access to all sites, including Gmail,
        active tabs, storage, scripting and network request rules. It can contact Firestore and
        Google’s AI service.
      </Notice>
      <Panel>
        <ol className="divided">
          {steps.map(([title, detail], i) => (
            <li key={title} className="pad flex gap-4">
              <span className="mono muted">0{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p className="mt-1">{detail}</p>
                {i === 1 && (
                  <div className="actions mt-3">
                    <code>chrome://extensions</code>
                    <CopyButton value="chrome://extensions" />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Panel>
      <p className="small">
        For scans and reporting, run PhishGuard at <code>http://localhost:3000</code> with its
        analysis service on port 8000. Reload the extension after replacing its files.
      </p>
    </Page>
  );
}
