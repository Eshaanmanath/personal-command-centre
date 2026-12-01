"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Mail,
  Settings,
  LogOut,
  FolderKanban,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Tasks", href: "/dashboard/tasks", icon: CheckSquare },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Inbox", href: "/dashboard/inbox", icon: Mail },
  { label: "Projects", href: "/dashboard/projects", icon: FolderKanban },
];

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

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

      <nav className="dock" aria-label="Main">
        <div className="dock-group">
          {navigation.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`dock-item ${isActive(href) ? "active" : ""}`}
              aria-label={label}
              aria-current={isActive(href) ? "page" : undefined}
            >
              <Icon size={22} strokeWidth={1.8} />
              <span className="dock-label">{label}</span>
            </Link>
          ))}
        </div>

        <span className="dock-divider" aria-hidden="true" />

        <div className="dock-group">
          <Link
            href="/dashboard/telegram"
            className={`dock-item ${isActive("/dashboard/telegram") ? "active" : ""}`}
            aria-label="Settings"
            aria-current={isActive("/dashboard/telegram") ? "page" : undefined}
          >
            <Settings size={22} strokeWidth={1.8} />
            <span className="dock-label">Settings</span>
          </Link>

          <button
            type="button"
            className="dock-item"
            onClick={handleSignOut}
            aria-label="Sign out"
          >
            <LogOut size={22} strokeWidth={1.8} />
            <span className="dock-label">Sign out</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
