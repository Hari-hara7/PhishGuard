"use client";
import { History, Trash2, RotateCcw } from "lucide-react";
import { useHistory, type Entry } from "@/lib/history";
import { names, type Kind } from "@/lib/scan";
import { Button } from "@/components/ui/button";
import { ConfirmedDate } from "@/components/ui/date";
import { Confirm, Notice, Empty, Loading, usePages } from "@/components/ui/controls";
import { StatusBadge } from "./Result";
export function Entries({ items, restore }: { items: Entry[]; restore?: (item: Entry) => void }) {
  const { rows, pagination } = usePages(items);
  return (
    <>
      <ul className="divided">
        {rows.map((e) => (
          <li key={e.id} className="history-item between">
            <div className="grow basis-40">
              <div className="mono">{e.label}</div>
              <small>
                {names[e.kind]} · <ConfirmedDate value={e.time} />
              </small>
            </div>
            <div className="actions">
              {e.legacy ? <small>Legacy scan</small> : <StatusBadge status={e.status} />}
              {restore && e.kind !== "doc" && (
                <Button size="sm" onClick={() => restore(e)}>
                  <RotateCcw size={14} />
                  Use {e.kind === "email" ? "domain" : "URL"}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {pagination}
    </>
  );
}
export function HistoryList({ kind, restore }: { kind: Kind; restore: (item: Entry) => void }) {
  const { entries, pending, clear, error, retry } = useHistory();
  const items = entries.filter((s) => kind === s.kind);
  if (pending) return <Loading />;
  return (
    <div className="stack">
      {error && (
        <Notice>
          Some history could not be loaded.{" "}
          <Button variant="link" onClick={retry}>
            Retry
          </Button>
        </Notice>
      )}
      {items.length ? (
        <>
          <Entries items={items} restore={restore} />
          <Confirm
            title="Clear scan history?"
            description={
              "This deletes all " +
              names[kind] +
              " scan records shown for this account, including other pages."
            }
            action="Clear history"
            onConfirm={() => clear(kind)}
          >
            <Button className="self-start" size="sm">
              <Trash2 size={16} />
              Clear history
            </Button>
          </Confirm>
        </>
      ) : (
        <Empty
          icon={History}
          title="No scans yet"
          description="Completed scans appear here when history is enabled."
        />
      )}
    </div>
  );
}
