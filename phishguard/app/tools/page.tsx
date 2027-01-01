import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Page, Panel } from "@/components/ui/page";
import { routes } from "@/lib/navigation";
const descriptions: Record<string, string> = {
  "/link": "Check a web address and optionally inspect the page for phishing signs.",
  "/batch": "Check up to 25 addresses together and export the results.",
  "/models": "Inspect the live service, training sources and model evaluation.",
  "/email": "Analyze a message and its sender domain.",
  "/doc": "Look for suspicious text and links in PDF, DOCX and TXT files.",
  "/scanner": "Review a sender and link together, or import an email file.",
  "/report": "Send a suspicious website to the review queue.",
  "/extension": "Check sites and emails while you browse.",
};
export default function Tools() {
  return (
    <Page narrow title="All tools" subtitle="Choose what you want to check.">
      <Panel className="divided">
        {Object.entries(descriptions).map(([path, description]) => {
          const { name, icon: Icon } = routes.find((r) => r.path === path)!;
          return (
            <Link key={path} className="list-link row pad" href={path}>
              <Icon size={20} />
              <div className="grow">
                <h3>{name}</h3>
                <p className="small mt-1">{description}</p>
              </div>
              <ArrowUpRight size={18} />
            </Link>
          );
        })}
      </Panel>
    </Page>
  );
}
