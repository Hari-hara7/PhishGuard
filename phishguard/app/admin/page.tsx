"use client";
import Link from "next/link";
import { useState } from "react";
import { collection, addDoc } from "firebase/firestore";
import { toast } from "sonner";
import { db } from "@/lib/firebase";
import { validUrl, address } from "@/lib/scan";
import { Page, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Input, Confirm } from "@/components/ui/controls";
import { Gate } from "@/components/layout/Account";
import Reports from "@/components/dashboard/Reports";
export default function Admin() {
  const [url, set] = useState("");
  const host = validUrl(url) ? new URL(address(url)).hostname : "";
  return (
    <Page title="Admin panel" subtitle="Manage website reports and extension blocking rules.">
      <Gate admin feature="access administrator tools">
        <Panel className="stack pad">
          <div className="between">
            <h2>Add to blocklist</h2>
            <Button asChild size="sm">
              <Link href="/admin-chat">Manage conversations</Link>
            </Button>
          </div>
          <div className="filters">
            <Input
              aria-label="Domain or URL"
              value={url}
              placeholder="Domain or website URL"
              onChange={(e) => set(e.target.value)}
            />
            <Confirm
              title="Block this domain?"
              description={
                "Add " +
                host +
                " to the public extension blocklist. This affects the entire domain."
              }
              action="Block domain"
              onConfirm={async () => {
                await addDoc(collection(db, "phishing_links"), { url: host, published: true });
                set("");
                toast.success("Domain added to blocklist");
              }}
            >
              <Button disabled={!host}>Block domain</Button>
            </Confirm>
          </div>
          {url && !host && <small data-tone="error">Enter a valid domain or URL.</small>}
        </Panel>
        <Reports admin />
      </Gate>
    </Page>
  );
}
