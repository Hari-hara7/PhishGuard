import Link from "next/link";
export default function Footer() {
  return (
    <footer className="between">
      <small>© {new Date().getFullYear()} PhishGuard</small>
      <nav aria-label="Footer" className="actions">
        <Link href="/tools">All tools</Link>
        <Link href="/chat">Community</Link>
        <Link href="/settings">Settings</Link>
      </nav>
    </footer>
  );
}
