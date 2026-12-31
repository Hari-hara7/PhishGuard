import Link from "next/link";
import { ArrowUpRight, BookOpen, Flag, Puzzle } from "lucide-react";
import Scanner from "@/components/scanners/Scanner";

const resources = [
  {
    title: "Browser extension",
    href: "/extension",
    icon: Puzzle,
    text: "Check sites and Gmail messages directly in Chrome.",
  },
  {
    title: "Security awareness",
    href: "/awareness",
    icon: BookOpen,
    text: "Learn to spot phishing attempts with short lessons and quizzes.",
  },
  {
    title: "Report a scam",
    href: "/report",
    icon: Flag,
    text: "Submit a suspicious website for community review.",
  },
];
function ScannerMark() {
  const rows = [
    "00000001110000000",
    "00000111111100000",
    "00111111111111100",
    "11111111111111111",
    "11111111111111111",
    "11111111111110011",
    "11111111111100111",
    "11111111111000111",
    "11110011110001111",
    "11110001100011111",
    "01111000000111110",
    "01111100001111110",
    "00111110011111100",
    "00111111111111100",
    "00011111111111000",
    "00001111111110000",
    "00000111111100000",
    "00000001110000000",
    "00000000100000000",
  ];
  return (
    <svg className="scanner-mark" viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
      <path
        d="M2 20V8q0-6 6-6h12m60 0h12q6 0 6 6v12m0 60v12q0 6-6 6H80M20 98H8q-6 0-6-6V80"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3"
      />
      {rows.map((row, y) =>
        row
          .split("")
          .map(
            (cell, x) =>
              cell === "1" && (
                <rect
                  key={x + "-" + y}
                  width="3.25"
                  height="3.25"
                  x={16.4 + 4 * x}
                  y={12.4 + 4 * y}
                  rx=".55"
                />
              ),
          ),
      )}
    </svg>
  );
}
export default function Home() {
  return (
    <div className="home">
      <section className="hero">
        <ScannerMark />
        <h1>Is it safe to open?</h1>
        <p>Check links, emails, and documents for signs of phishing.</p>
      </section>
      <Scanner />
      <section aria-label="Resources" className="resources">
        {resources.map(({ href, icon: Icon, title, text }) => (
          <Link href={href} key={href}>
            <Icon size={23} />
            <h2>
              {title}
              <ArrowUpRight size={16} />
            </h2>
            <p>{text}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
