import { Globe, Mail, MousePointerClick, ArrowRight, Download } from "lucide-react";
import Link from "next/link";
import { Page, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import manifest from "@/extension-build/manifest.json";
export default function Extension() {
  return (
    <Page
      narrow
      title="PhishGuard for Chrome"
      subtitle="Check a suspicious page or Gmail message without copying it by hand."
    >
      <div className="actions">
        <Button variant="primary" asChild>
          <Link href="/install">
            Installation guide
            <ArrowRight size={17} />
          </Link>
        </Button>
        <Button asChild>
          <a href="/assets/phishguard.zip" download>
            <Download size={16} />
            Download ZIP · v{manifest.version}
          </a>
        </Button>
      </div>
      <Panel className="divided">
        {(
          [
            [
              Globe,
              "Block known sites",
              "Chrome checks navigation against the included blocking rules.",
            ],
            [
              Mail,
              "Review Gmail warnings",
              "Local rules flag suspicious language. Choose Scan with PhishGuard to send an open message to the email scanner.",
            ],
            [
              MousePointerClick,
              "Check the current tab",
              "Open the extension to review a link, start a report or visit your dashboard.",
            ],
          ] as const
        ).map(([Icon, title, text]) => (
          <div className="row pad" key={title}>
            <Icon size={20} />
            <div>
              <h2 className="section-title">{title}</h2>
              <p className="mt-1">{text}</p>
            </div>
          </div>
        ))}
      </Panel>
      <small>
        The extension opens the web app at localhost:3000. The scanner requires a running analysis
        service.
      </small>
    </Page>
  );
}
