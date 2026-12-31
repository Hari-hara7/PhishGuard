import { Panel } from "@/components/ui/page";
import { statusLabels } from "@/lib/scan";
import type { Entry } from "@/lib/history";
export function Activity({ times }: { times: number[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    const count = times.filter((t) => new Date(t).toDateString() === date.toDateString()).length;
    return { label: date.toLocaleDateString(undefined, { weekday: "short" }), count };
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <figure>
      <figcaption>Activity · last 7 days</figcaption>
      <ul className="activity">
        {days.map((d) => (
          <li key={d.label}>
            <span>{d.count}</span>
            <div style={{ height: (80 * d.count) / max }} />
            {d.label}
          </li>
        ))}
      </ul>
    </figure>
  );
}
export function Breakdown({ counts }: { counts: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <figure>
      <figcaption>Distribution</figcaption>
      <ul className="distribution">
        {Object.entries(counts).map(([label, count]) => (
          <li key={label}>
            <div className="between">
              <span>{label}</span>
              <span>{count}</span>
            </div>
            <div className="track">
              <div style={{ width: (count / max) * 100 + "%" }} />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}
export function ScanOverview({ items }: { items: Entry[] }) {
  const counted = items.filter((e) => !e.legacy && e.status !== "failed");
  if (!counted.length) return null;
  const stats = { Safe: 0, Suspicious: 0, Malicious: 0, Inconclusive: 0 };
  counted.forEach((e) => {
    if (e.status !== "failed") stats[statusLabels[e.status] as keyof typeof stats]++;
  });
  return (
    <Panel className="divided">
      <div className="stats pad">
        <div>
          Saved scans<strong>{counted.length}</strong>
        </div>
        <div>
          Flagged<strong>{stats.Malicious + stats.Suspicious}</strong>
        </div>
        <div>
          Inconclusive<strong>{stats.Inconclusive}</strong>
        </div>
      </div>
      <div className="two pad">
        <Activity times={counted.map((e) => e.time)} />
        <Breakdown counts={stats} />
      </div>
    </Panel>
  );
}
