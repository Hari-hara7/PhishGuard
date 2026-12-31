"use client";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";
export default function Failed({ reset }: { reset: () => void }) {
  return (
    <Page title="Couldn’t load this page" subtitle="Please try loading the page again.">
      <Button className="justify-self-start" onClick={reset}>
        Retry
      </Button>
    </Page>
  );
}
