import { Page } from "@/components/ui/page";
import Scanner from "@/components/scanners/Scanner";
export default function ScanPage() {
  return (
    <Page narrow title="URL scanner" subtitle="Check a web address without visiting it.">
      <Scanner initial="link" fixed />
    </Page>
  );
}
