import Link from "next/link";
export function Brand() {
  return (
    <Link href="/" aria-label="PhishGuard home" className="brand">
      <svg width="30" height="32" viewBox="0 0 30 32" fill="none" aria-hidden>
        <path fill="currentColor" d="M15 1 28 6v9c0 7-5.8 12.5-13 16C7.8 27.5 2 22 2 15V6z" />
        <path
          d="m9 15 4 4 8-9"
          stroke="black"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <span>PhishGuard</span>
    </Link>
  );
}
