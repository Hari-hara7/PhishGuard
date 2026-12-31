import { Page } from "@/components/ui/page";
import Scanner from "@/components/scanners/Scanner";
export default function ScanPage() {
  return (
    <Page
      narrow
      title="Document scanner"
      subtitle="Check the text and links in a PDF, Word document or text file."
    >
      <Scanner initial="doc" fixed />
    </Page>
  );
}
