"use client";
import Link from "next/link";
import { useState } from "react";
import { ScanLine, Plus } from "lucide-react";
import { useHistory } from "@/lib/history";
import { names, statusLabels } from "@/lib/scan";
import { Button } from "@/components/ui/button";
import { Page, Panel } from "@/components/ui/page";
import { Select, Empty, Loading, Notice } from "@/components/ui/controls";
import { Entries } from "@/components/scanners/History";
import { ScanOverview } from "@/components/dashboard/Charts";
import Reports from "@/components/dashboard/Reports";
import { Gate } from "@/components/layout/Account";
export default function Dashboard() {
  const { entries, pending, error, retry } = useHistory();
  const [period, setPeriod] = useState("0"),
    [kind, setKind] = useState(""),
    [status, setStatus] = useState("");
  const start = Number(period)
    ? new Date().setHours(0, 0, 0, 0) - (Number(period) - 1) * 86400000
    : 0;
  const items = entries.filter(
    (e) =>
      (!kind || kind === e.kind) &&
      (!status || (!e.legacy && status === e.status)) &&
      e.time >= start,
  );
  return (
    <Page
      title="Dashboard"
      subtitle="Review saved scans and community reports."
      action={
        <div className="actions">
          <Button asChild>
            <Link href="/report">Report scam</Link>
          </Button>
          <Button variant="primary" asChild>
            <Link href="/">
              <Plus size={16} />
              New scan
            </Link>
          </Button>
        </div>
      }
    >
      <section className="stack">
        <div className="between">
          <h2>Scan overview</h2>
          <div className="filters">
            <Select label="Scan type" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">All tools</option>
              {Object.entries(names).map(([k, n]) => (
                <option value={k} key={k}>
                  {n}
                </option>
              ))}
            </Select>
            <Select label="Result" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All results</option>
              {Object.entries(statusLabels)
                .filter(([k]) => k !== "failed")
                .map(([k, n]) => (
                  <option value={k} key={k}>
                    {n}
                  </option>
                ))}
            </Select>
            <Select label="Date range" value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="0">All time</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </Select>
          </div>
        </div>
        {error && (
          <Notice>
            Some history is unavailable.{" "}
            <Button variant="link" onClick={retry}>
              Retry
            </Button>
          </Notice>
        )}
        {pending ? (
          <Loading />
        ) : !items.length ? (
          <Panel>
            <Empty
              icon={ScanLine}
              title={entries.length ? "No scans match your filters" : "No saved scans"}
              description={
                entries.length
                  ? "Try a different tool or date range."
                  : "Run a scan to see your activity here. This device keeps up to ten local records per tool."
              }
            >
              <Button asChild>
                <Link href="/tools">Explore tools</Link>
              </Button>
            </Empty>
          </Panel>
        ) : (
          <>
            <ScanOverview items={items} />
            <Panel className="pad">
              <h2>Recent scans</h2>
              <Entries items={items} key={kind + status + period} />
            </Panel>
            <small>
              Totals reflect saved API results only. Legacy scans have no confirmed source. Local
              history is limited to ten records per tool.
            </small>
          </>
        )}
      </section>
      <section className="border-t pt-6">
        <Gate feature="review and export community reports">
          <Reports />
        </Gate>
      </section>
    </Page>
  );
}
