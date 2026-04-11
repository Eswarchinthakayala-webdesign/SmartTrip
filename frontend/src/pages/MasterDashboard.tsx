import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/lib/ThemeProvider";
import { motion, AnimatePresence } from "framer-motion";
import {
  Navigation, Map as MapIcon, DollarSign, Cloud, Briefcase,
  ShieldAlert, Users, LayoutDashboard, LogOut, Sparkles,
  Bell, Sun, Moon, PanelLeftClose, PanelLeftOpen, Plus,
  Compass, Download, TrendingUp, Menu, Plane, Terminal,
  ChevronRight, MoreHorizontal,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import ExpenseManager from "@/components/modules/ExpenseManager";
import { WeatherAlerts } from "@/components/modules/WeatherAlerts";
import ChecklistManager from "@/components/modules/ChecklistManager";
import ItineraryManager from "@/components/modules/ItineraryManager";
import { ConversationalPlanner } from "@/components/ConversationalPlanner";
import { ChatPanel } from "@/components/ChatPanel";
import { Logo } from "@/components/Logo";
import { ExportModal } from "@/components/ExportModal";
import { BookingManager } from "@/components/modules/BookingManager";
import SafetyManager from "@/components/modules/SafetyManager";
import { GroupManager } from "@/components/modules/GroupManager";
import { useSearchParams } from "react-router-dom";

/* ─── Types ──────────────────────────────────────────────────────── */
interface DashboardStats {
  totalSpending: string;
  currentTrip: string;
  agentsReady: string;
  status: string;
  tripId?: string | number | null;
  weather?: { temp: string; summary: string };
}

interface Trip {
  id: string | number;
  destination: string;
  date: string;
  plan?: string;
  is_group?: boolean;
}

/* ─── Nav items ──────────────────────────────────────────────────── */
const NAV_ITEMS = [
  { id: "overview",   label: "Overview",       icon: LayoutDashboard },
  { id: "my-trips",   label: "My trips",       icon: Compass },
  { id: "ai-chat",    label: "AI concierge",   icon: Sparkles },
  { id: "itinerary",  label: "Itinerary",      icon: MapIcon },
  { id: "expenses",   label: "Expenses",       icon: DollarSign },
  { id: "packing",    label: "Packing",        icon: Briefcase },
  { id: "weather",    label: "Weather",        icon: Cloud },
  { id: "safety",     label: "Safety",         icon: ShieldAlert },
  { id: "group",      label: "Group trip",     icon: Users },
];

/* ─── Sidebar item ───────────────────────────────────────────────── */
const SidebarItem: React.FC<{
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick?: () => void;
  danger?: boolean;
  badge?: boolean;
  expanded: boolean;
}> = ({ icon: Icon, label, active = false, onClick, danger = false, badge = false, expanded }) => {
  const btn = (
    <button
      onClick={onClick}
      className={`
        w-full flex items-center rounded-xl transition-all duration-150 relative
        ${expanded ? "gap-2.5 px-3 py-2.5" : "justify-center px-0 py-2.5"}
        ${active
          ? "bg-[rgba(217,119,87,0.12)] dark:bg-[rgba(232,144,110,0.1)] text-[#C4623E] dark:text-[#F0A882]"
          : danger
            ? "text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
            : "text-muted-foreground hover:text-foreground hover:bg-muted"}
      `}
    >
      {active && (
        <motion.div
          layoutId="sidebar-indicator"
          className="absolute left-0 w-[3px] h-5 rounded-full bg-[#D97757] dark:bg-[#E8906E]"
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      )}
      <div className="relative shrink-0">
        <Icon className={`w-[18px] h-[18px] ${active ? "text-[#D97757] dark:text-[#E8906E]" : ""}`} />
        {badge && (
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#D97757] dark:bg-[#E8906E]" />
        )}
      </div>
      {expanded && (
        <motion.span
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-[13px] font-medium whitespace-nowrap"
        >
          {label}
        </motion.span>
      )}
    </button>
  );

  if (!expanded) {
    return (
      <Tooltip delayDuration={100}>
        <TooltipTrigger asChild>{btn}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={10} className="text-xs font-medium">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }
  return btn;
};

/* ─── Stat card ──────────────────────────────────────────────────── */
const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  accent?: boolean;
}> = ({ label, value, sub, accent }) => (
  <div
    className={`rounded-2xl p-5 border ${
      accent
        ? "bg-[rgba(217,119,87,0.06)] dark:bg-[rgba(232,144,110,0.06)] border-[rgba(217,119,87,0.2)] dark:border-[rgba(232,144,110,0.18)]"
        : "bg-card border-border"
    }`}
  >
    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">{label}</p>
    <div className="text-2xl font-bold text-foreground leading-tight">{value}</div>
    {sub && <div className="mt-2 text-xs text-muted-foreground">{sub}</div>}
  </div>
);

/* ─── Page header ────────────────────────────────────────────────── */
const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  onMenuOpen: () => void;
  user: any;
  theme: string;
  toggleTheme: () => void;
}> = ({ title, subtitle, onMenuOpen, user, theme, toggleTheme }) => (
  <header className="flex items-center justify-between mb-7 shrink-0">
    <div className="flex items-center gap-3">
      <button
        onClick={onMenuOpen}
        className="lg:hidden p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>
      <div>
        <h1
          className="text-2xl font-bold text-foreground tracking-tight"
          style={{ fontFamily: "'Lora', Georgia, serif" }}
        >
          {title}
        </h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
    </div>

    <div className="flex items-center gap-2">
      <button
        onClick={toggleTheme}
        className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        title={theme === "light" ? "Switch to dark" : "Switch to light"}
      >
        {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
      </button>
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-card border border-border">
        <div className="w-7 h-7 rounded-full bg-[rgba(217,119,87,0.15)] dark:bg-[rgba(232,144,110,0.15)] flex items-center justify-center text-[11px] font-semibold text-[#C4623E] dark:text-[#F0A882] border border-[rgba(217,119,87,0.25)] shrink-0">
          {(user?.username?.[0] ?? user?.full_name?.[0] ?? "U").toUpperCase()}
        </div>
        <span className="text-[13px] font-medium text-foreground hidden sm:block">
          {user?.username ?? user?.full_name ?? "Traveler"}
        </span>
      </div>
    </div>
  </header>
);

/* ─── Trip card ──────────────────────────────────────────────────── */
const TripCard: React.FC<{
  trip: Trip;
  onViewItinerary: () => void;
  onGroupClick: () => void;
}> = ({ trip, onViewItinerary, onGroupClick }) => (
  <div className="rounded-2xl border border-border bg-card p-5 hover:border-[rgba(217,119,87,0.3)] dark:hover:border-[rgba(232,144,110,0.25)] transition-colors group">
    <div className="flex items-start justify-between mb-4">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[rgba(217,119,87,0.1)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.2)]">
        <MapIcon className="w-4 h-4 text-[#D97757] dark:text-[#E8906E]" />
      </div>
      {trip.is_group ? (
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
          Group
        </span>
      ) : (
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
          Solo
        </span>
      )}
    </div>

    <h3 className="text-base font-semibold text-foreground mb-1 leading-tight">{trip.destination}</h3>
    <p className="text-xs text-muted-foreground mb-5">
      {new Date(trip.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
    </p>

    <div className="flex gap-2">
      <button
        onClick={onViewItinerary}
        className="flex-1 py-2 rounded-xl text-xs font-medium text-foreground bg-muted hover:bg-muted/80 transition-colors"
      >
        View itinerary
      </button>
      <button
        onClick={onGroupClick}
        className="flex-1 py-2 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 border border-[rgba(217,119,87,0.25)] text-[#C4623E] dark:text-[#F0A882] hover:bg-[rgba(217,119,87,0.06)] dark:hover:bg-[rgba(232,144,110,0.08)]"
      >
        <Users className="w-3.5 h-3.5" />
        {trip.is_group ? "View squad" : "Create group"}
      </button>
    </div>
  </div>
);

/* ─── Main export ────────────────────────────────────────────────── */
export default function MasterDashboard() {
  const { user, logout, token } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";
  const setActiveTab = (tab: string) => setSearchParams({ tab });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [itinerary, setItinerary] = useState("");
  const [isPlanning, setIsPlanning] = useState(false);
  const [planningLogs, setPlanningLogs] = useState<string[]>([]);
  const [destination, setDestination] = useState("");
  const [currentTripId, setCurrentTripId] = useState<string | number | null>(null);
  const [tripPlannerKey, setTripPlannerKey] = useState(0);
  const [allTrips, setAllTrips] = useState<Trip[]>([]);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>({
    totalSpending: "₹0.00",
    currentTrip: "No active trip",
    agentsReady: "4 / 4",
    status: "NO PLAN",
  });
  const logsEndRef = useRef<HTMLDivElement>(null);

  /* ── Live planning logs via WS ─────────────────────────────── */
  useEffect(() => {
    if (!isPlanning) return;
    const baseUrl = import.meta.env.VITE_API_BASE_URL.replace(/^http/, 'ws');
    const wsUrl = `${baseUrl}/plan-logs/ws`;
    const ws = new WebSocket(wsUrl);
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === "log") {
        setPlanningLogs((p) => [...p.slice(-20), data.content]);
      }
    };
    ws.onerror = (e) => console.error("[planning-logs]", e);
    return () => ws.close();
  }, [isPlanning]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [planningLogs]);

  /* ── Data fetching ─────────────────────────────────────────── */
  const fetchDashboardStats = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/dashboard/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDashboardStats(data);
        if (data.tripId) setCurrentTripId(data.tripId);
        if (data.currentTrip && data.currentTrip !== "No active trip") setDestination(data.currentTrip);
        fetchAllTrips();
      }
    } catch (e) { console.error("[dashboard]", e); }
  };

  const fetchAllTrips = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/all`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setAllTrips(await res.json());
    } catch (e) { console.error("[trips]", e); }
  };

  const fetchLatestItinerary = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/itinerary/latest`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.plan) setItinerary(data.plan);
        if (data.destination) setDestination(data.destination);
      }
    } catch (e) { console.error("[itinerary]", e); }
  };

  useEffect(() => { if (token) { fetchDashboardStats(); } }, [token]);
  useEffect(() => { if (token && currentTripId) fetchLatestItinerary(); }, [currentTripId, token]);

  /* ── Plan generation ───────────────────────────────────────── */
  const handlePlanningSubmit = async (prefs: any) => {
    setIsPlanning(true);
    setPlanningLogs([]);
    setDestination(prefs.destination ?? "");
    setItinerary("");
    setActiveTab("itinerary");
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/generate-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(prefs),
      });
      const data = await res.json();
      setItinerary(data.plan ?? "");
      if (data.id) setCurrentTripId(data.id);
      fetchDashboardStats();
    } catch (e) { console.error("[generate-plan]", e); }
    finally { setIsPlanning(false); }
  };

  const handleNav = (id: string) => {
    setActiveTab(id);
    if (window.innerWidth < 1024) setSidebarOpen(false);
  };

  const pageTitle: Record<string, string> = {
    overview: "Overview",
    "my-trips": "My trips",
    "ai-chat": "AI concierge",
    itinerary: "Itinerary",
    expenses: "Expenses",
    packing: "Packing",
    bookings: "Bookings",
    weather: "Weather",
    safety: "Safety",
    group: "Group trip",
    "new-trip": "Plan a trip",
  };

  const userName = user?.username ?? user?.full_name ?? "Traveler";
  const userInitial = (user?.username?.[0] ?? user?.full_name?.[0] ?? "U").toUpperCase();
  const isFullscreen = ["ai-chat", "new-trip"].includes(activeTab);

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">

      {/* Mobile overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside
        className={`
          flex flex-col bg-card border-r border-border z-50 transition-all duration-250 ease-in-out shrink-0
          fixed lg:relative h-full
          ${sidebarOpen ? "w-56 translate-x-0" : "w-[60px] -translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Logo */}
        <div className={`flex items-center py-5 ${sidebarOpen ? "px-4" : "justify-center px-0"}`}>
          <Logo size={26} showText={sidebarOpen} />
        </div>

        {/* Toggle + new trip */}
        <div className={`flex flex-col gap-0.5 ${sidebarOpen ? "px-3" : "px-2"} pb-2`}>
          <SidebarItem
            icon={sidebarOpen ? PanelLeftClose : PanelLeftOpen}
            label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
            onClick={() => setSidebarOpen((p) => !p)}
            expanded={sidebarOpen}
          />
          <SidebarItem
            icon={Plus}
            label="New trip"
            expanded={sidebarOpen}
            onClick={() => {
              setItinerary("");
              setCurrentTripId(null);
              setDestination("");
              setTripPlannerKey((p) => p + 1);
              handleNav("new-trip");
            }}
          />
        </div>

        <div className={`${sidebarOpen ? "mx-3" : "mx-2"} border-t border-border`} />

        {/* Nav */}
        <nav className={`flex-1 flex flex-col gap-0.5 ${sidebarOpen ? "px-3" : "px-2"} py-2 overflow-y-auto`}
          style={{ scrollbarWidth: "none" }}
        >
          {NAV_ITEMS.map((item) => (
            <SidebarItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={activeTab === item.id}
              onClick={() => handleNav(item.id)}
              expanded={sidebarOpen}
            />
          ))}
        </nav>

        <div className={`${sidebarOpen ? "mx-3" : "mx-2"} border-t border-border`} />

        {/* Footer */}
        <div className={`flex flex-col gap-0.5 ${sidebarOpen ? "px-3" : "px-2"} py-2`}>
          <SidebarItem
            icon={theme === "light" ? Moon : Sun}
            label={theme === "light" ? "Dark mode" : "Light mode"}
            onClick={toggleTheme}
            expanded={sidebarOpen}
          />
          <SidebarItem
            icon={Download}
            label="Export trip"
            onClick={() => setExportOpen(true)}
            badge
            expanded={sidebarOpen}
          />
          <SidebarItem
            icon={LogOut}
            label="Log out"
            onClick={logout}
            danger
            expanded={sidebarOpen}
          />

          {/* User */}
          <div className={`mt-1 border-t border-border pt-2`}>
            <button
              onClick={() => !sidebarOpen && setSidebarOpen(true)}
              className={`w-full flex items-center rounded-xl hover:bg-muted transition-colors ${sidebarOpen ? "gap-2.5 px-3 py-2.5" : "justify-center py-2.5"}`}
            >
              <div className="w-7 h-7 rounded-full bg-[rgba(217,119,87,0.15)] border border-[rgba(217,119,87,0.25)] flex items-center justify-center text-[11px] font-semibold text-[#C4623E] dark:text-[#F0A882] shrink-0">
                {userInitial}
              </div>
              {sidebarOpen && (
                <div className="text-left min-w-0">
                  <p className="text-[13px] font-semibold text-foreground truncate leading-tight">{userName}</p>
                  <p className="text-[10px] text-muted-foreground truncate">SmartTrip AI</p>
                </div>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ─────────────────────────────────────────────────── */}
      <main
        className={`flex-1 flex flex-col min-w-0 transition-colors duration-300 ${
          isFullscreen
            ? "overflow-hidden"
            : "overflow-y-auto p-5 lg:p-8"
        }`}
      >
        {/* Page header (not shown for fullscreen tabs) */}
        {!isFullscreen && (
          <PageHeader
            title={pageTitle[activeTab] ?? "Dashboard"}
            subtitle={
              activeTab === "overview"
                ? `Welcome back, ${userName.split(" ")[0]}`
                : undefined
            }
            onMenuOpen={() => setSidebarOpen(true)}
            user={user}
            theme={theme}
            toggleTheme={toggleTheme}
          />
        )}

        <AnimatePresence mode="wait">

          {/* ── Overview ──────────────────────────────────────── */}
          {activeTab === "overview" && (
            <motion.div key="overview"
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="space-y-6"
            >
              {/* Stats row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  accent
                  label="Total spending"
                  value={<span className="text-[#D97757] dark:text-[#E8906E]">{dashboardStats.totalSpending}</span>}
                  sub={
                    <span className="flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" /> Updated in real-time
                    </span>
                  }
                />
                <StatCard
                  label="Active trip"
                  value={dashboardStats.currentTrip}
                  sub={
                    <span className={`flex items-center gap-1.5 font-medium ${dashboardStats.status === "ACTIVE" ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${dashboardStats.status === "ACTIVE" ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground/40"}`} />
                      {dashboardStats.status}
                      {dashboardStats.weather?.temp && (
                        <span className="ml-auto text-muted-foreground font-normal flex items-center gap-1">
                          <Cloud className="w-3 h-3" /> {dashboardStats.weather.temp}
                        </span>
                      )}
                    </span>
                  }
                />
                <StatCard
                  label="AI agents"
                  value={dashboardStats.agentsReady}
                  sub="All systems operational"
                />
              </div>

              {/* Quick actions */}
              <div className="rounded-2xl border border-border bg-card p-6">
                <h3 className="text-sm font-semibold text-foreground mb-4">Quick actions</h3>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => handleNav("new-trip")}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white bg-[#D97757] dark:bg-[#C4623E] hover:bg-[#C4623E] dark:hover:bg-[#B5532F] active:scale-[0.98] transition-all"
                  >
                    <Sparkles className="w-4 h-4" /> Plan a new trip
                  </button>
                  <button
                    onClick={() => handleNav("my-trips")}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium text-foreground border border-border hover:bg-muted transition-colors"
                  >
                    <Compass className="w-4 h-4" /> View all trips
                  </button>
                  <button
                    onClick={() => handleNav("ai-chat")}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium text-[#D97757] dark:text-[#E8906E] border border-[rgba(217,119,87,0.25)] hover:bg-[rgba(217,119,87,0.06)] transition-colors"
                  >
                    <Sparkles className="w-4 h-4" /> AI concierge
                  </button>
                </div>
              </div>

              {/* Checklist + Expense inline */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <ChecklistManager tripId={currentTripId} token={token ?? ""} />
                <ExpenseManager tripId={currentTripId} token={token ?? ""} />
              </div>

              <WeatherAlerts destination={destination} />
            </motion.div>
          )}

          {/* ── New trip ───────────────────────────────────────── */}
          {activeTab === "new-trip" && (
            <motion.div key="new-trip"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="h-full flex flex-col min-h-0 p-4 lg:p-6"
            >
              {isPlanning ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-8 text-center px-6">
                  {/* Spinner */}
                  <div className="flex flex-col items-center gap-4">
                    <div className="relative w-14 h-14">
                      <motion.div
                        className="absolute inset-0 rounded-full border-2 border-[rgba(217,119,87,0.25)]"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        style={{ borderTopColor: "#D97757" }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Sparkles className="w-5 h-5 text-[#D97757] dark:text-[#E8906E]" />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-foreground" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                        Designing your journey
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">AI agents are building your itinerary…</p>
                    </div>
                  </div>

                  {/* Terminal */}
                  <div className="w-full max-w-2xl rounded-xl border border-border overflow-hidden" style={{ background: "#0d1117" }}>
                    <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#21262d]" style={{ background: "#161b22" }}>
                      <div className="w-3 h-3 rounded-full" style={{ background: "#ff5f57" }} />
                      <div className="w-3 h-3 rounded-full" style={{ background: "#febc2e" }} />
                      <div className="w-3 h-3 rounded-full" style={{ background: "#28c840" }} />
                      <div className="flex items-center gap-1.5 ml-3" style={{ color: "#8b949e" }}>
                        <Terminal className="w-3 h-3" />
                        <span className="font-mono text-[11px]">crewai-engine · planning</span>
                      </div>
                    </div>
                    <div className="p-4 h-56 overflow-y-auto" style={{ scrollbarWidth: "thin", scrollbarColor: "#30363d transparent" }}>
                      {planningLogs.length === 0 ? (
                        <div className="font-mono text-xs" style={{ color: "#8b949e" }}>
                          Establishing agent protocols…
                          <span className="inline-block w-1.5 h-3.5 bg-[#8b949e] ml-1 animate-blink align-middle" />
                        </div>
                      ) : (
                        planningLogs.map((log, i) => {
                          const color =
                            log.includes("Agent") ? "#79c0ff" :
                            log.includes("Tool") ? "#7ee787" :
                            log.includes("Weather") ? "#56d364" :
                            "#c9d1d9";
                          return (
                            <div key={i} className="flex gap-2 mb-1.5 font-mono text-[12px] leading-relaxed">
                              <span style={{ color: "#484f58" }} className="select-none shrink-0">❯</span>
                              <span style={{ color }}>{log}</span>
                            </div>
                          );
                        })
                      )}
                      <div ref={logsEndRef} />
                    </div>
                  </div>
                </div>
              ) : (
                <ConversationalPlanner
                  key={tripPlannerKey}
                  onPlanGenerated={handlePlanningSubmit}
                />
              )}
            </motion.div>
          )}

          {/* ── My trips ───────────────────────────────────────── */}
          {activeTab === "my-trips" && (
            <motion.div key="my-trips"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            >
              {allTrips.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center gap-4">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-[rgba(217,119,87,0.1)] border border-[rgba(217,119,87,0.2)]">
                    <Compass className="w-6 h-6 text-[#D97757] dark:text-[#E8906E]" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground mb-1">No trips yet</h3>
                    <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
                      Start planning your first adventure and it will appear here.
                    </p>
                  </div>
                  <button
                    onClick={() => handleNav("new-trip")}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#D97757] dark:bg-[#C4623E] hover:bg-[#C4623E] transition-colors"
                  >
                    <Plus className="w-4 h-4" /> Plan a trip
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {allTrips.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      onViewItinerary={() => { setCurrentTripId(trip.id); handleNav("itinerary"); }}
                      onGroupClick={() => { setCurrentTripId(trip.id); handleNav("group"); }}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── AI Chat (fullscreen) ───────────────────────────── */}
          {activeTab === "ai-chat" && (
            <motion.div key="ai-chat"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full h-full flex flex-col min-h-0"
            >
              <ChatPanel />
            </motion.div>
          )}

          {/* ── Itinerary ──────────────────────────────────────── */}
          {activeTab === "itinerary" && (
            <motion.div key="itinerary"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full"
            >
              <ItineraryManager itinerary={itinerary} isPlanning={isPlanning} />
            </motion.div>
          )}

          {/* ── Expenses ───────────────────────────────────────── */}
          {activeTab === "expenses" && (
            <motion.div key="expenses"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full"
            >
              <ExpenseManager tripId={currentTripId} token={token ?? ""} />
            </motion.div>
          )}

          {/* ── Packing ────────────────────────────────────────── */}
          {activeTab === "packing" && (
            <motion.div key="packing"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full"
            >
              <ChecklistManager tripId={currentTripId} token={token ?? ""} />
            </motion.div>
          )}


          {/* ── Weather ────────────────────────────────────────── */}
          {activeTab === "weather" && (
            <motion.div key="weather"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full"
            >
              <WeatherAlerts destination={destination} />
            </motion.div>
          )}

          {/* ── Safety ─────────────────────────────────────────── */}
          {activeTab === "safety" && (
            <motion.div key="safety"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full"
            >
              <SafetyManager tripId={currentTripId} token={token ?? ""} />
            </motion.div>
          )}

          {/* ── Group ──────────────────────────────────────────── */}
          {activeTab === "group" && (
            <motion.div key="group"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full"
            >
              <GroupManager
                tripId={currentTripId?.toString() ?? ""}
                token={token ?? ""}
                onRefresh={fetchDashboardStats}
              />
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        token={token ?? ""}
      />
    </div>
  );
}