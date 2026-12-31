import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";
export default function Missing() {
  return (
    <Page narrow title="Page not found" subtitle="This address doesn’t point to a PhishGuard page.">
      <Button className="justify-self-start" variant="primary" asChild>
        <Link href="/">Return to scanner</Link>
      </Button>
    </Page>
  );
}
