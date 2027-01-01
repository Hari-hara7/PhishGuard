import { Page } from "@/components/ui/page";
import Scanner from "@/components/scanners/Scanner";
export default function ScanPage() {
  return (
    <Page
      narrow
      title="URL scanner"
      subtitle="Check an address and optionally inspect the public page."
    >
      <Scanner initial="link" fixed />
    </Page>
  );
}
