"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Droplets, FileText, Menu, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api/client";
import { cn } from "@/lib/utils";

interface TopbarProps {
  onMobileMenuOpen: () => void;
  className?: string;
}

interface HealthDto {
  status: string;
}

export default function Topbar({ onMobileMenuOpen, className }: TopbarProps) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    apiGet<HealthDto>("/api/health")
      .then(() => {
        if (active) setOffline(false);
      })
      .catch(() => {
        if (active) setOffline(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <header
      className={cn(
        "relative flex items-center gap-3 px-4 sm:px-6 lg:px-8 h-16 border-b border-border bg-white/85 backdrop-blur-md sticky top-0 z-10",
        className
      )}
    >
      {/* Subtle colorful top accent line */}
      <span
        aria-hidden
        className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500"
      />

      {/* Mobile hamburger */}
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden flex-shrink-0"
        onClick={onMobileMenuOpen}
        aria-label="Open navigation menu"
      >
        <Menu className="size-5" />
      </Button>

      {/* Workspace label */}
      <div className="hidden md:flex items-center gap-2 text-xs min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-50 to-teal-50 border border-sky-200/80 px-3 py-1 font-semibold text-sky-900">
          <Droplets className="size-3.5 text-cyan-600" />
          Rooftop Rainwater Harvesting
        </span>
        <span className="text-muted-foreground font-medium">
          Planning &amp; Simulation Suite
        </span>
      </div>

      {/* Spacer */}
      <div className="flex-1 min-w-0" />

      {/* Offline alert shown only if backend is unreachable */}
      {offline && (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive bg-destructive/10 rounded-full px-3 py-1 border border-destructive/20 whitespace-nowrap">
          <AlertTriangle className="size-3.5" />
          Server Offline
        </span>
      )}

      {/* Clean quick actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex border-sky-200 hover:bg-sky-50 hover:text-sky-900"
          render={<Link href="/rainfall/upload" />}
        >
          <Upload className="size-3.5 text-cyan-600" />
          Upload CSV
        </Button>
        <Button
          size="sm"
          className="bg-gradient-to-r from-blue-600 to-teal-600 text-white hover:from-blue-700 hover:to-teal-700 shadow-xs"
          render={<Link href="/reports" />}
        >
          <FileText className="size-3.5" />
          <span className="hidden sm:inline">Export Report</span>
          <span className="sm:hidden">Reports</span>
        </Button>
      </div>
    </header>
  );
}
