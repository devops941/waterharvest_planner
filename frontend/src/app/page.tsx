import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calculator,
  CheckCircle2,
  CloudRain,
  Compass,
  Droplet,
  Droplets,
  FileSpreadsheet,
  FileText,
  GitCompare,
  GraduationCap,
  Home,
  Layers,
  LayoutDashboard,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const MODULES = [
  {
    icon: CloudRain,
    title: "Rainfall Data & Anomaly Detection",
    href: "/rainfall/analysis",
    tag: "Daily & Monthly",
    accentBorder: "border-t-2 border-t-blue-500 hover:border-blue-400/70",
    iconWrap:
      "bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-sm shadow-blue-500/25 group-hover:scale-105",
    tagStyle: "bg-blue-50 text-blue-700 border-blue-200/80",
    linkStyle: "text-blue-600",
    description:
      "Import daily rainfall CSVs with automatic detection of missing dates, duplicate rows, negative entries, and normal-vs-actual deviations.",
  },
  {
    icon: Building2,
    title: "Site & Roof Catchment Modelling",
    href: "/site-profile",
    tag: "Site Profiles",
    accentBorder: "border-t-2 border-t-indigo-500 hover:border-indigo-400/70",
    iconWrap:
      "bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-500/25 group-hover:scale-105",
    tagStyle: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    linkStyle: "text-indigo-600",
    description:
      "Save building profiles using length × width or manual catchment area, roof material run-off coefficients, and district context.",
  },
  {
    icon: Calculator,
    title: "Harvesting Potential Calculator",
    href: "/calculator",
    tag: "Catchment Yield",
    accentBorder: "border-t-2 border-t-teal-500 hover:border-teal-400/70",
    iconWrap:
      "bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-sm shadow-teal-500/25 group-hover:scale-105",
    tagStyle: "bg-teal-50 text-teal-700 border-teal-200/80",
    linkStyle: "text-teal-600",
    description:
      "Compute theoretical rooftop collection volumes, efficiency losses, and monthly summaries with clear data-coverage indicators.",
  },
  {
    icon: Droplet,
    title: "Daily Tank Water-Balance Simulator",
    href: "/tank-simulator",
    tag: "Water Balance",
    accentBorder: "border-t-2 border-t-cyan-500 hover:border-cyan-400/70",
    iconWrap:
      "bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-sm shadow-cyan-500/25 group-hover:scale-105",
    tagStyle: "bg-cyan-50 text-cyan-700 border-cyan-200/80",
    linkStyle: "text-cyan-600",
    description:
      "Simulate daily inflow, storage carryover, tank overflow, supplied water, and unmet demand against your tank size and usage.",
  },
  {
    icon: GitCompare,
    title: "Multi-Parameter Scenario Comparison",
    href: "/scenarios",
    tag: "Tank Sizing",
    accentBorder: "border-t-2 border-t-violet-500 hover:border-violet-400/70",
    iconWrap:
      "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm shadow-violet-500/25 group-hover:scale-105",
    tagStyle: "bg-violet-50 text-violet-700 border-violet-200/80",
    linkStyle: "text-violet-600",
    description:
      "Compare tank capacities side-by-side or vary roof area, efficiency, tank size, and demand together to find the right fit.",
  },
  {
    icon: FileText,
    title: "Executive PDF & CSV Reports",
    href: "/reports",
    tag: "Downloadable",
    accentBorder: "border-t-2 border-t-amber-500 hover:border-amber-400/70",
    iconWrap:
      "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/25 group-hover:scale-105",
    tagStyle: "bg-amber-50 text-amber-700 border-amber-200/80",
    linkStyle: "text-amber-600",
    description:
      "Generate downloadable multi-section PDF assessments and structured CSV logs backed by your actual rainfall records.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: Upload,
    title: "Import & Validate Rainfall Data",
    iconStyle: "bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-sm shadow-blue-500/25",
    stepColor: "text-blue-500/25",
    cardBorder: "border-t-2 border-t-blue-500",
    description:
      "Upload daily rainfall observations. Dry days (0 mm) are preserved while duplicates, missing dates, and invalid rows are flagged clearly.",
  },
  {
    step: "02",
    icon: Layers,
    title: "Configure Roof & Tank Parameters",
    iconStyle: "bg-gradient-to-br from-cyan-600 to-teal-500 text-white shadow-sm shadow-cyan-500/25",
    stepColor: "text-teal-500/25",
    cardBorder: "border-t-2 border-t-teal-500",
    description:
      "Enter your building roof dimensions, material efficiency, starting storage, and daily household or facility water demand.",
  },
  {
    step: "03",
    icon: BarChart3,
    title: "Simulate, Compare & Export",
    iconStyle: "bg-gradient-to-br from-emerald-600 to-green-500 text-white shadow-sm shadow-emerald-500/25",
    stepColor: "text-emerald-500/25",
    cardBorder: "border-t-2 border-t-emerald-500",
    description:
      "Explore interactive charts on the dashboard, compare tank sizing scenarios, and download print-ready PDF or CSV reports.",
  },
];

const USE_CASES = [
  {
    icon: Home,
    title: "Homeowners & Residences",
    iconStyle: "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-500/25",
    cardBorder: "border-t-2 border-t-sky-500",
    description:
      "Estimate how much rooftop rain your house can capture and pick a cost-effective storage tank for gardening, cleaning, or daily utility needs.",
  },
  {
    icon: Compass,
    title: "Architects & Civil Planners",
    iconStyle: "bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm shadow-teal-500/25",
    cardBorder: "border-t-2 border-t-teal-500",
    description:
      "Evaluate roof material efficiency trade-offs, overflow risks, and seasonal reliability across multiple building configurations.",
  },
  {
    icon: GraduationCap,
    title: "Campuses & Institutions",
    iconStyle: "bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-sm shadow-emerald-500/25",
    cardBorder: "border-t-2 border-t-emerald-500",
    description:
      "Compare storage scenarios across large terrace catchments and export clear feasibility reports for water conservation planning.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* ── Sticky Navigation Bar ── */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="h-[3px] w-full bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500" />
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex items-center justify-center size-9 rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 text-white shadow-sm shadow-blue-500/25 transition-transform duration-200 group-hover:scale-105">
              <Droplets className="size-5" />
            </div>
            <div>
              <span className="font-bold text-sm sm:text-base tracking-tight block leading-none bg-gradient-to-r from-blue-700 to-teal-600 bg-clip-text text-transparent">
                WaterHarvest Planner
              </span>
              <span className="text-[11px] text-muted-foreground hidden sm:block mt-0.5">
                Rooftop Rainwater Potential &amp; Tank Simulator
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <a href="#modules" className="hover:text-blue-600 transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-cyan-600 transition-colors">
              How It Works
            </a>
            <a href="#use-cases" className="hover:text-emerald-600 transition-colors">
              Who It&apos;s For
            </a>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex border-sky-200 text-sky-700 hover:bg-sky-50 hover:text-sky-800"
              render={<Link href="/rainfall/upload" />}
            >
              <Upload className="size-3.5" />
              Upload CSV
            </Button>
            <Button
              size="sm"
              className="bg-gradient-to-r from-blue-600 to-teal-600 hover:from-blue-700 hover:to-teal-700 text-white border-0 shadow-sm"
              render={<Link href="/dashboard" />}
            >
              Open Dashboard
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </nav>
      </header>

      {/* ── Hero Section ── */}
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-sky-100/75 via-cyan-50/45 to-emerald-50/55">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-blue-400/20 blur-3xl animate-float-slow"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/3 left-1/2 size-72 rounded-full bg-cyan-400/15 blur-3xl animate-float-slow stagger-2"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 right-0 size-96 rounded-full bg-emerald-400/20 blur-3xl animate-float-slow stagger-3"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/85 px-3.5 py-1 text-xs font-semibold text-sky-700 shadow-xs">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              Madurai District Hydrological Planning
            </div>

            <h1 className="animate-fade-up stagger-1 text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight leading-[1.08]">
              Precision Rooftop{" "}
              <span className="bg-gradient-to-r from-blue-600 via-cyan-600 to-emerald-600 bg-clip-text text-transparent">
                Rainwater Harvesting
              </span>{" "}
              &amp; Tank Sizing
            </h1>

            <p className="animate-fade-up stagger-2 text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
              Transform daily rainfall records into actionable catchment estimates,
              daily tank water-balance simulations, multi-scenario comparisons,
              and downloadable PDF &amp; CSV planning reports.
            </p>

            <div className="animate-fade-up stagger-3 flex flex-wrap gap-3 pt-1">
              <Button
                size="lg"
                className="px-6 font-semibold bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 hover:from-blue-700 hover:via-cyan-700 hover:to-teal-700 text-white border-0 shadow-md shadow-blue-500/20 hover:shadow-lg transition-all"
                render={<Link href="/dashboard" />}
              >
                <LayoutDashboard className="size-4" />
                Launch Analytics Dashboard
                <ArrowRight className="size-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="px-6 bg-white/85 border-sky-200 text-sky-800 hover:bg-sky-50 transition-all hover:-translate-y-0.5"
                render={<Link href="/rainfall/upload" />}
              >
                <Upload className="size-4" />
                Import Rainfall CSV
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-teal-700 hover:bg-teal-50/80 hover:text-teal-800 transition-all hover:translate-x-0.5"
                render={<Link href="/tank-simulator" />}
              >
                Run Tank Simulator
              </Button>
            </div>

            {/* Physical equation pill */}
            <div className="animate-fade-up stagger-4 rounded-xl border border-sky-200/80 bg-white/85 backdrop-blur-sm p-4 max-w-xl shadow-xs border-l-4 border-l-cyan-500">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 mb-1">
                Verified Catchment Model
              </p>
              <p className="font-mono text-xs sm:text-sm text-foreground">
                Harvested Water (L) = Roof Area (m²) × Rainfall (mm) × Collection Efficiency
              </p>
            </div>
          </div>

          {/* Right column: End-to-End Planning Flow Card */}
          <div className="lg:col-span-5 animate-fade-up stagger-2">
            <Card className="border-sky-200/80 border-t-4 border-t-blue-500 shadow-lg bg-white/95 backdrop-blur-sm">
              <CardHeader className="border-b border-border pb-4 bg-gradient-to-r from-sky-50/70 to-teal-50/50">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-blue-950">
                    <Droplets className="size-4 text-blue-600" />
                    End-to-End Planning Workflow
                  </CardTitle>
                  <Badge className="text-[11px] bg-gradient-to-r from-blue-600 to-teal-500 text-white border-0">
                    4 Stages
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-5 space-y-3.5">
                {[
                  {
                    icon: FileSpreadsheet,
                    title: "1. Rainfall Audit & Cleanup",
                    detail: "Detects duplicates, missing dates & anomalies while keeping 0 mm dry days.",
                    badge: "Data Quality",
                    iconBg: "bg-blue-100 text-blue-600",
                    badgeCls: "border-blue-200 bg-blue-50 text-blue-700",
                    rowBg: "bg-blue-50/35 hover:bg-blue-50/70 hover:border-blue-200",
                  },
                  {
                    icon: Building2,
                    title: "2. Roof Catchment & Efficiency",
                    detail: "Concrete, metal sheet, tile or custom run-off coefficients saved per building.",
                    badge: "Site Profile",
                    iconBg: "bg-indigo-100 text-indigo-600",
                    badgeCls: "border-indigo-200 bg-indigo-50 text-indigo-700",
                    rowBg: "bg-indigo-50/35 hover:bg-indigo-50/70 hover:border-indigo-200",
                  },
                  {
                    icon: Droplets,
                    title: "3. Daily Tank Water-Balance",
                    detail: "Tracks inflow, overflow, supplied water, unmet demand & end storage.",
                    badge: "Simulation",
                    iconBg: "bg-teal-100 text-teal-600",
                    badgeCls: "border-teal-200 bg-teal-50 text-teal-700",
                    rowBg: "bg-teal-50/35 hover:bg-teal-50/70 hover:border-teal-200",
                  },
                  {
                    icon: FileText,
                    title: "4. Scenario Matrix & Reports",
                    detail: "Compare tank sizes or roof setups and export PDF & CSV summaries.",
                    badge: "PDF / CSV",
                    iconBg: "bg-amber-100 text-amber-600",
                    badgeCls: "border-amber-200 bg-amber-50 text-amber-700",
                    rowBg: "bg-amber-50/35 hover:bg-amber-50/70 hover:border-amber-200",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className={`flex items-start gap-3 rounded-lg border border-border/80 p-3 transition-all duration-200 hover:translate-x-0.5 ${item.rowBg}`}
                    >
                      <div className={`p-2 rounded-lg shrink-0 ${item.iconBg}`}>
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-xs font-semibold text-foreground">
                            {item.title}
                          </p>
                          <Badge variant="outline" className={`text-[10px] h-4 px-1.5 ${item.badgeCls}`}>
                            {item.badge}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* ── Core Modules Grid ── */}
      <section id="modules" className="py-20 px-4 sm:px-6 bg-background">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <Badge className="mb-3 bg-sky-100 text-sky-700 border-sky-200 hover:bg-sky-100">
                Integrated Workspace
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Complete Rainwater Planning Suite
              </h2>
              <p className="text-muted-foreground max-w-2xl text-sm sm:text-base mt-2">
                Every stage of rooftop rainwater harvesting analysis—from daily rainfall validation to multi-tank comparison and PDF reporting.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="border-sky-200 text-sky-700 hover:bg-sky-50"
              render={<Link href="/dashboard" />}
            >
              View Live Dashboard
              <ArrowRight className="size-3.5" />
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link key={mod.title} href={mod.href} className="group block">
                  <Card className={`h-full transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${mod.accentBorder}`}>
                    <CardContent className="pt-6 flex flex-col h-full">
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <div className={`p-2.5 rounded-xl transition-transform duration-200 ${mod.iconWrap}`}>
                          <Icon className="size-5" />
                        </div>
                        <Badge variant="outline" className={`text-[11px] font-medium ${mod.tagStyle}`}>
                          {mod.tag}
                        </Badge>
                      </div>
                      <h3 className="font-semibold text-base text-foreground mb-2 group-hover:text-blue-700 transition-colors">
                        {mod.title}
                      </h3>
                      <p className="text-sm text-muted-foreground leading-relaxed flex-1">
                        {mod.description}
                      </p>
                      <div className={`mt-4 pt-3 border-t border-border/60 flex items-center text-xs font-semibold ${mod.linkStyle}`}>
                        Open module
                        <ArrowRight className="size-3.5 ml-1 transition-transform group-hover:translate-x-1" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Workflow Section ── */}
      <section id="workflow" className="py-20 px-4 sm:px-6 bg-gradient-to-b from-sky-50/60 via-cyan-50/35 to-emerald-50/45 border-y border-border">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <Badge className="mb-3 bg-teal-100 text-teal-800 border-teal-200 hover:bg-teal-100">
              3-Step Engineering Flow
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              From Raw Rainfall CSV to Decision-Ready Sizing
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base mt-2 max-w-xl mx-auto">
              Consistent hydrological balance calculations with transparent assumptions and zero fabricated data.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.step}
                  className={`relative overflow-hidden bg-white/90 transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${item.cardBorder}`}
                >
                  <CardContent className="pt-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className={`p-2.5 rounded-xl ${item.iconStyle}`}>
                        <Icon className="size-5" />
                      </div>
                      <span className={`text-2xl font-extrabold font-mono ${item.stepColor}`}>
                        {item.step}
                      </span>
                    </div>
                    <h3 className="font-semibold text-base text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Who It's For Section ── */}
      <section id="use-cases" className="py-20 px-4 sm:px-6 bg-background">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <Badge className="mb-3 bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100">
              Practical Applications
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Built for Homes, Planners &amp; Institutions
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base mt-2 max-w-xl mx-auto">
              Whether sizing a single residential sump or evaluating campus rooftops, every metric is grounded in real daily rainfall records.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {USE_CASES.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className={`transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${item.cardBorder}`}
                >
                  <CardContent className="pt-6 space-y-3">
                    <div className={`p-2.5 rounded-xl w-fit ${item.iconStyle}`}>
                      <Icon className="size-5" />
                    </div>
                    <h3 className="font-semibold text-base text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ── */}
      <section className="py-16 px-4 sm:px-6 bg-gradient-to-r from-blue-600 via-cyan-600 to-emerald-600 text-white">
        <div className="max-w-4xl mx-auto text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Ready to evaluate your rooftop harvesting potential?
          </h2>
          <p className="text-white/85 text-sm sm:text-base max-w-xl mx-auto">
            Upload your district rainfall dataset, configure a site profile, and generate a complete PDF/CSV feasibility report in minutes.
          </p>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <Button
              size="lg"
              className="bg-white text-blue-700 hover:bg-sky-50 font-semibold shadow-md"
              render={<Link href="/dashboard" />}
            >
              Open Analytics Dashboard
              <ArrowRight className="size-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              render={<Link href="/reports" />}
            >
              Generate PDF / CSV Report
            </Button>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="py-8 px-4 sm:px-6 border-t border-border bg-gradient-to-r from-sky-50/50 via-background to-emerald-50/40">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Droplets className="size-4 text-blue-600" />
            <span className="text-sm font-semibold text-foreground">
              WaterHarvest Planner
            </span>
            <span className="text-xs">— Madurai District, Tamil Nadu</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground text-center sm:text-right">
            <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
            Planning estimates only — results depend on supplied rainfall datasets and user assumptions.
          </div>
        </div>
      </footer>
    </div>
  );
}
