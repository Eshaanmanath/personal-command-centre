"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Mail,
  StickyNote,
  Settings,
  LogOut,
  Command,
  FolderKanban,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Tasks", href: "/dashboard/tasks", icon: CheckSquare },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Inbox", href: "/dashboard/inbox", icon: Mail },
  { label: "Notes", href: "/dashboard/notes", icon: StickyNote },
  { label: "Projects", href: "/dashboard/projects", icon: FolderKanban}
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

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Command size={18} />
          </div>
          <div>
            <strong>Command Centre</strong>
            <span>Personal workspace</span>
          </div>
        </div>

        <div className="nav-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, href, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/dashboard" && pathname.startsWith(href));

            return (
              <Link
                key={href}
                href={href}
                className={`nav-link ${active ? "active" : ""}`}
              >
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <Link href="/dashboard/telegram" className={`nav-link ${pathname.startsWith("/dashboard/telegram") ? "active" : ""}`}>
            <Settings size={18} />
            <span>Settings</span>
          </Link>

          <button
            type="button"
            className="nav-link sign-out"
            onClick={handleSignOut}
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>

          <div className="sidebar-user">
            <div className="avatar">E</div>
            <div>
              <strong>Personal</strong>
              <span>Owner account</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="topbar-label">YOUR SPACE</span>
            <span className="topbar-divider">/</span>
            <span className="topbar-current">
              {navigation.find(({ href }) =>
                href === "/dashboard"
                  ? pathname === href
                  : pathname === href || pathname.startsWith(`${href}/`)
              )?.label ?? "Workspace"}
            </span>
          </div>

          <div className="status-pill">
            <span className="status-dot" />
            All systems ready
          </div>
        </header>

        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}