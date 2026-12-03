"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Mail,
  Settings,
  LogOut,
  FolderKanban,
  Palette,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import PixelIcon, { type PixelIconName } from "@/components/pixel-icons";

const navigation: Array<{
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  pixel: PixelIconName;
}> = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, pixel: "home" },
  { label: "Tasks", href: "/dashboard/tasks", icon: CheckSquare, pixel: "tasks" },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays, pixel: "calendar" },
  { label: "Inbox", href: "/dashboard/inbox", icon: Mail, pixel: "inbox" },
  { label: "Projects", href: "/dashboard/projects", icon: FolderKanban, pixel: "projects" },
];

const THEMES = ["clean", "pixel", "grit"] as const;
type Theme = (typeof THEMES)[number];

const THEME_LABEL: Record<Theme, string> = { clean: "Clean", pixel: "Pixel", grit: "Grit" };
const THEME_TOAST: Record<Theme, { title: string; body: string }> = {
  clean: { title: "Clean", body: "Back to the quiet look." },
  pixel: { title: "Advancement made!", body: "Pixel mode unlocked." },
  grit: { title: "Film grain on", body: "Sand, soot and static." },
};

function readTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return value === "pixel" || value === "grit" ? value : "clean";
}

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>("clean");
  const [toast, setToast] = useState<Theme | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setTheme(readTheme());
  }, []);

  const cycleTheme = useCallback(() => {
    const next = THEMES[(THEMES.indexOf(readTheme()) + 1) % THEMES.length];
    if (next === "clean") {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = next;
    }
    try {
      localStorage.setItem("pcc-theme", next);
    } catch {
      // storage can be unavailable (private mode); the theme just won't persist
    }
    setTheme(next);
    setToast(next);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Hotbar shortcuts: press 1-5 to jump between pages
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < navigation.length) {
        router.push(navigation[index].href);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="app-shell">
      <main className="main-area">
        <div className="page-content">{children}</div>
      </main>

      <Link href="/dashboard" className="brand-tile" aria-label="Home">
        <span>M</span>
        <span>E</span>
        <span>H</span>
        <span>Q</span>
      </Link>

      {toast ? (
        <div className="theme-toast" role="status" key={toast}>
          <span className="theme-toast-icon">
            <PixelIcon name="theme" />
          </span>
          <div>
            <strong>{THEME_TOAST[toast].title}</strong>
            <span>{THEME_TOAST[toast].body}</span>
          </div>
        </div>
      ) : null}

      <nav className="dock" aria-label="Main">
        <div className="dock-group">
          {navigation.map(({ label, href, icon: Icon, pixel }, index) => (
            <Link
              key={href}
              href={href}
              className={`dock-item ${isActive(href) ? "active" : ""}`}
              aria-label={label}
              aria-current={isActive(href) ? "page" : undefined}
              aria-keyshortcuts={String(index + 1)}
            >
              <Icon className="dock-icon-clean" size={22} strokeWidth={1.8} />
              <span className="dock-icon-pixel">
                <PixelIcon name={pixel} />
              </span>
              <span className="dock-key" aria-hidden="true">
                {index + 1}
              </span>
              <span className="dock-label">{label}</span>
            </Link>
          ))}
        </div>

        <span className="dock-divider" aria-hidden="true" />

        <div className="dock-group">
          <button
            type="button"
            className="dock-item"
            onClick={cycleTheme}
            aria-label={`Theme: ${THEME_LABEL[theme]}. Switch theme`}
          >
            <Palette className="dock-icon-clean" size={22} strokeWidth={1.8} />
            <span className="dock-icon-pixel">
              <PixelIcon name="theme" />
            </span>
            <span className="dock-label">Theme · {THEME_LABEL[theme]}</span>
          </button>

          <Link
            href="/dashboard/telegram"
            className={`dock-item ${isActive("/dashboard/telegram") ? "active" : ""}`}
            aria-label="Settings"
            aria-current={isActive("/dashboard/telegram") ? "page" : undefined}
          >
            <Settings className="dock-icon-clean" size={22} strokeWidth={1.8} />
            <span className="dock-icon-pixel">
              <PixelIcon name="settings" />
            </span>
            <span className="dock-label">Settings</span>
          </Link>

          <button type="button" className="dock-item" onClick={handleSignOut} aria-label="Sign out">
            <LogOut className="dock-icon-clean" size={22} strokeWidth={1.8} />
            <span className="dock-icon-pixel">
              <PixelIcon name="signout" />
            </span>
            <span className="dock-label">Sign out</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
