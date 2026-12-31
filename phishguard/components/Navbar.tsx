"use client";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import * as Tooltip from "@radix-ui/react-tooltip";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Script from "next/script";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { Toaster } from "sonner";
import {
  Search,
  Menu,
  ChevronRight,
  ChevronDown,
  PanelLeft,
  LogOut,
  Settings,
  CornerDownLeft,
  Flag,
} from "lucide-react";
import { routes, homeNav, visibleRoutes } from "@/lib/navigation";
import { Button } from "./ui/button";
import { Modal, SearchField, Tip, Empty } from "./ui/controls";
import { useAccount, SignIn } from "./layout/Account";
import { Brand } from "./layout/Brand";
import Footer from "./Footer";

const tracking = "G-DCRZEV2SJE";
function Analytics({ path }: { path: string }) {
  const { prefs, loading } = useAccount();
  const allowed = !loading && prefs.privacy.shareAnalytics;
  useEffect(() => {
    const w = window as Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    Reflect.set(w, "ga-disable-" + tracking, !allowed);
    if (!allowed) return;
    if (!w.gtag) {
      w.dataLayer = [];
      w.gtag = function sendAnalytics() {
        // The gtag queue consumes an Arguments object for each command.
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer?.push(arguments);
      };
      w.gtag("js", new Date());
    }
    w.gtag("config", tracking, { page_path: path, page_location: location.origin + path });
  }, [allowed, path]);
  return allowed ? (
    <Script src={"https://www.googletagmanager.com/gtag/js?id=" + tracking} />
  ) : null;
}
function AccountMenu() {
  const { user, authenticate } = useAccount();
  if (!user) return <SignIn />;
  const name = user.displayName || user.email || "Anonymous";
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>
        <Button className="account" aria-label="Account menu">
          <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          <ChevronDown size={14} />
        </Button>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className="menu" align="end" sideOffset={8}>
          <Dropdown.Label className="small block p-3">{name}</Dropdown.Label>
          <Dropdown.Item asChild>
            <Link href="/settings">
              <Settings size={16} /> Settings
            </Link>
          </Dropdown.Item>
          {user.isAnonymous && (
            <Dropdown.Item onSelect={() => authenticate()}>Sign in with Google</Dropdown.Item>
          )}
          <Dropdown.Item onSelect={() => authenticate("logout")}>
            <LogOut size={16} /> Sign out
          </Dropdown.Item>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
function Navigation({
  path,
  collapsed = false,
  close,
}: {
  path: string;
  collapsed?: boolean;
  close?: () => void;
}) {
  const { isAdmin } = useAccount();
  const items = visibleRoutes(isAdmin);
  return (
    <nav aria-label="Main navigation" className="nav-list">
      {items.map(({ path: href, icon: Icon, name, group }, i) => {
        const item = (
          <Link
            href={href}
            aria-label={name}
            aria-current={href === path ? "page" : undefined}
            onClick={close}
          >
            <Icon size={18} />
            {!collapsed && name}
          </Link>
        );
        return (
          <div key={href}>
            {items[i - 1]?.group !== group && (
              <div className="nav-label">{!collapsed && group}</div>
            )}
            {collapsed ? <Tip label={name}>{item}</Tip> : item}
          </div>
        );
      })}
    </nav>
  );
}
function Commands({ open, change }: { open: boolean; change: (v: boolean) => void }) {
  const { isAdmin } = useAccount();
  const router = useRouter();
  const [search, setSearch] = useState(""),
    [index, setIndex] = useState(0);
  const list = visibleRoutes(isAdmin).filter((r) =>
    (r.name + " " + r.group + " " + r.path).toLowerCase().includes(search.toLowerCase().trim()),
  );
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [index, search]);
  return (
    <Modal title="Jump to" open={open} onOpenChange={change}>
      <div
        onKeyDown={(e) => {
          if (!list.length || e.target instanceof HTMLAnchorElement) return;
          if (e.key === "Enter") {
            change(false);
            router.push(list[index]?.path || list[0].path);
          }
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            setIndex((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length);
          }
        }}
      >
        <SearchField
          label="Search pages and tools"
          value={search}
          onChange={(s) => {
            setSearch(s);
            setIndex(0);
          }}
          autoFocus
        />
        <nav className="commands nav-list" aria-label="Search results">
          {list.map(({ name, path, icon: Icon }, i) => (
            <Link
              key={path}
              ref={index === i ? active : null}
              href={path}
              data-focus={index === i}
              onClick={() => change(false)}
            >
              <Icon size={18} />
              {name}
              {index === i && <CornerDownLeft size={16} className="ml-auto" />}
            </Link>
          ))}
        </nav>
        <span className="sr-only" aria-live="polite">
          {list[index]?.name}
        </span>
        {!list.length && <Empty title="No matching pages" />}
      </div>
    </Modal>
  );
}
export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/$/, "") || "/",
    home = path === "/";
  const current = routes.find((r) => r.path === path);
  const commandButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false),
    [drawer, setDrawer] = useState(false),
    [collapsed, toggle] = useState(false);
  const [shortcut, setShortcut] = useState("Ctrl K");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘ K");
    function handle(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector("[role=dialog]") || open) setOpen(!open);
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [open]);
  useEffect(() => {
    document.title =
      (home ? "Phishing scanner" : current?.name || "Page not found") + " | PhishGuard";
  }, [home, current]);
  return (
    <Tooltip.Provider delayDuration={300}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Analytics path={current?.path || "/404"} />
      <div className={home ? "site" : collapsed ? "workspace collapsed" : "workspace"}>
        {!home && (
          <aside className="sidebar">
            <Brand />
            <Navigation path={path} collapsed={collapsed} />
          </aside>
        )}
        <div className="body">
          <header className="top">
            <div className="top-inner">
              <div className="row">
                <Modal
                  title="Navigation"
                  kind="drawer"
                  open={drawer}
                  onOpenChange={setDrawer}
                  trigger={
                    <Button
                      className="mobile-menu"
                      variant="ghost"
                      size="icon"
                      aria-label="Open navigation"
                    >
                      <Menu size={22} />
                    </Button>
                  }
                >
                  <Navigation path={path} close={() => setDrawer(false)} />
                </Modal>
                {home ? (
                  <Brand />
                ) : (
                  <>
                    <Button
                      className="desktop-toggle"
                      variant="ghost"
                      size="icon"
                      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                      aria-expanded={!collapsed}
                      onClick={() => toggle(!collapsed)}
                    >
                      <PanelLeft size={18} />
                    </Button>
                    <nav className="crumb" aria-label="Breadcrumb">
                      <Link href="/">PhishGuard</Link>
                      <ChevronRight size={14} />
                      <span>{current?.name || "Not found"}</span>
                    </nav>
                  </>
                )}
              </div>
              {home && (
                <nav className="home-nav" aria-label="Main navigation">
                  {homeNav.map((r) => (
                    <Link
                      key={r.path}
                      href={r.path}
                      aria-current={r.path === path ? "page" : undefined}
                    >
                      {r.path === "/" ? "Scanner" : r.name}
                    </Link>
                  ))}
                </nav>
              )}
              <div className="row top-actions">
                <Button
                  ref={commandButton}
                  className="command-trigger"
                  variant="ghost"
                  onClick={() => setOpen(true)}
                  aria-label={"Search pages and tools, " + shortcut}
                  aria-keyshortcuts="Control+k Meta+k"
                >
                  <Search size={18} />
                  <kbd aria-hidden="true">{shortcut}</kbd>
                </Button>
                {home && (
                  <Button className="report-link" asChild>
                    <Link href="/report">
                      <Flag size={15} />
                      Report scam
                    </Link>
                  </Button>
                )}
                <AccountMenu />
              </div>
            </div>
          </header>
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          {home && <Footer />}
        </div>
      </div>
      {open && (
        <Commands
          open={open}
          change={(v) => {
            setOpen(v);
            if (!v) requestAnimationFrame(() => commandButton.current?.focus());
          }}
        />
      )}
      <Toaster
        theme="dark"
        position="bottom-center"
        toastOptions={{
          style: {
            background: "var(--raised)",
            color: "var(--text)",
            borderColor: "var(--interactive)",
          },
        }}
      />
    </Tooltip.Provider>
  );
}
