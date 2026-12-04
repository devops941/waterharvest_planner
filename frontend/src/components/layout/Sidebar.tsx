"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Upload,
  CloudRain,
  Calculator,
  Droplets,
  GitCompare,
  FileText,
  FolderKanban,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  Home,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  activeBg: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview & Data",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        iconBg: "bg-blue-100 text-blue-600",
        activeBg: "bg-gradient-to-br from-blue-600 to-indigo-600 text-white",
      },
      {
        label: "Site & Roof Profile",
        href: "/site-profile",
        icon: Building2,
        iconBg: "bg-indigo-100 text-indigo-600",
        activeBg: "bg-gradient-to-br from-indigo-600 to-violet-600 text-white",
      },
      {
        label: "Rainfall Upload",
        href: "/rainfall/upload",
        icon: Upload,
        iconBg: "bg-cyan-100 text-cyan-700",
        activeBg: "bg-gradient-to-br from-cyan-600 to-teal-600 text-white",
      },
      {
        label: "Rainfall Analysis",
        href: "/rainfall/analysis",
        icon: CloudRain,
        iconBg: "bg-sky-100 text-sky-600",
        activeBg: "bg-gradient-to-br from-sky-600 to-blue-600 text-white",
      },
    ],
  },
  {
    title: "Engineering Tools",
    items: [
      {
        label: "Harvesting Calculator",
        href: "/calculator",
        icon: Calculator,
        iconBg: "bg-teal-100 text-teal-700",
        activeBg: "bg-gradient-to-br from-teal-600 to-emerald-600 text-white",
      },
      {
        label: "Tank Simulator",
        href: "/tank-simulator",
        icon: Droplets,
        iconBg: "bg-emerald-100 text-emerald-700",
        activeBg: "bg-gradient-to-br from-emerald-600 to-green-600 text-white",
      },
      {
        label: "Scenario Comparison",
        href: "/scenarios",
        icon: GitCompare,
        iconBg: "bg-violet-100 text-violet-700",
        activeBg: "bg-gradient-to-br from-violet-600 to-purple-600 text-white",
      },
    ],
  },
  {
    title: "Outputs & System",
    items: [
      {
        label: "Reports",
        href: "/reports",
        icon: FileText,
        iconBg: "bg-amber-100 text-amber-700",
        activeBg: "bg-gradient-to-br from-amber-500 to-orange-600 text-white",
      },
      {
        label: "Saved Projects",
        href: "/projects",
        icon: FolderKanban,
        iconBg: "bg-rose-100 text-rose-700",
        activeBg: "bg-gradient-to-br from-rose-500 to-pink-600 text-white",
      },
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        iconBg: "bg-slate-100 text-slate-600",
        activeBg: "bg-gradient-to-br from-slate-700 to-slate-900 text-white",
      },
    ],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "flex flex-col h-full bg-gradient-to-b from-sky-50/80 via-card to-teal-50/50 border-r border-sidebar-border transition-all duration-300 ease-in-out select-none",
        collapsed ? "w-[68px]" : "w-64"
      )}
    >
      {/* Brand Header */}
      <Link
        href="/"
        onClick={onNavigate}
        className={cn(
          "group flex items-center gap-3 h-16 border-b border-sidebar-border/80 bg-white/70 hover:bg-white transition-colors shrink-0",
          collapsed ? "justify-center px-2" : "px-4"
        )}
      >
        <div className="flex-shrink-0 flex items-center justify-center size-9 rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
          <Droplets className="size-4.5" />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <span className="bg-gradient-to-r from-blue-700 to-teal-600 bg-clip-text text-transparent font-bold text-sm tracking-tight leading-none block truncate">
              WaterHarvest
            </span>
            <span className="text-[11px] font-medium text-muted-foreground block mt-1 truncate">
              Rainwater Suite
            </span>
          </div>
        )}
      </Link>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
        {NAV_GROUPS.map((group, groupIdx) => (
          <div key={group.title} className="space-y-1.5">
            {!collapsed ? (
              <div className="px-2.5 flex items-center gap-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary/70">
                  {group.title}
                </p>
                <div className="h-px flex-1 bg-gradient-to-r from-primary/20 to-transparent" />
              </div>
            ) : (
              groupIdx > 0 && <div className="mx-2 h-px bg-border/60 my-2" />
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-all duration-150",
                      collapsed && "justify-center px-0 mx-1",
                      isActive
                        ? "bg-gradient-to-r from-primary/12 via-secondary/15 to-transparent text-primary font-semibold ring-1 ring-primary/20 shadow-xs"
                        : "text-foreground/75 hover:bg-white/90 hover:text-foreground hover:shadow-2xs hover:translate-x-0.5"
                    )}
                  >
                    {isActive && !collapsed && (
                      <span
                        aria-hidden
                        className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-gradient-to-b from-blue-600 to-teal-500"
                      />
                    )}

                    <span
                      className={cn(
                        "flex items-center justify-center size-7 rounded-lg flex-shrink-0 transition-transform duration-150 group-hover:scale-105",
                        isActive ? `${item.activeBg} shadow-xs` : item.iconBg
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>

                    {!collapsed && (
                      <>
                        <span className="flex-1 whitespace-nowrap overflow-hidden text-ellipsis">
                          {item.label}
                        </span>
                        {isActive && (
                          <ChevronRight className="size-3.5 text-primary/70 shrink-0" />
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Footer */}
      <div className="border-t border-sidebar-border/80 p-2.5 space-y-2 bg-white/60">
        {!collapsed && (
          <Link
            href="/"
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-xl border border-sky-200/80 bg-gradient-to-r from-sky-50 to-teal-50/70 px-3 py-2 text-xs font-medium text-sky-900 hover:border-primary/40 hover:shadow-xs transition-all"
          >
            <Home className="size-3.5 text-primary shrink-0" />
            <span className="truncate">Back to Landing Page</span>
          </Link>
        )}

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-white hover:text-foreground transition-colors",
              collapsed ? "justify-center px-0" : "justify-between"
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <>
                <span>Collapse menu</span>
                <PanelLeftClose className="size-4" />
              </>
            )}
          </button>
        )}
      </div>
    </aside>
  );
}
