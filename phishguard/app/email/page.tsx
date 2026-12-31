import { Page } from "@/components/ui/page";
import Scanner from "@/components/scanners/Scanner";
export default function ScanPage() {
  return (
    <Page
      narrow
      title="Email scanner"
      subtitle="Check a message and its sender domain for signs of phishing."
    >
      <Scanner initial="email" fixed />
    </Page>
  );
}
