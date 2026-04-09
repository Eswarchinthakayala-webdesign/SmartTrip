import React, { useState, useEffect } from 'react';
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/lib/ThemeProvider";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Navigation, 
  Map as MapIcon, 
  DollarSign, 
  Cloud, 
  Briefcase, 
  ShieldAlert, 
  Users, 
  LayoutDashboard, 
  LogOut,
  Sparkles,
  Search,
  ChevronRight,
  Bell,
  Sun,
  Moon,
  PanelLeftOpen,
  PanelLeftClose,
  Plus,
  Compass,
  Download,
  TrendingUp,
  Menu,
  Trash2,
  Plane,
  Terminal
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ExpenseManager } from "@/components/modules/ExpenseManager";
import { WeatherAlerts } from "@/components/modules/WeatherAlerts";
import { ChecklistManager } from "@/components/modules/ChecklistManager";
import { ItineraryManager } from "@/components/modules/ItineraryManager";
import { ConversationalPlanner } from "@/components/ConversationalPlanner";
import { TravelForm } from "@/components/TravelForm";
import { ChatPanel } from "@/components/ChatPanel";
import { Logo } from "@/components/Logo";

const CardWrapper = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="bg-card border border-border/50 rounded-2xl shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
        <div className="px-6 py-4 border-b border-border/50 bg-muted/30">
            <h3 className="font-bold text-foreground flex items-center gap-2" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                {title}
            </h3>
        </div>
        <div className="p-6">
            {children}
        </div>
    </div>
);

export default function MasterDashboard() {
  const { user, logout, token } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [itinerary, setItinerary] = useState('');
  const [isPlanning, setIsPlanning] = useState(false);
  const [planningLogs, setPlanningLogs] = useState<string[]>([]);
  const [destination, setDestination] = useState('London, UK');

  useEffect(() => {
    if (!isPlanning) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch("http://localhost:5000/api/plan-logs");
        if (res.ok) {
          const data = await res.json();
          if (data.logs?.length > 0) setPlanningLogs(data.logs.slice(-10));
        }
      } catch (err) {
        console.error("Failed to fetch logs", err);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlanning]);

  const [currentTripId, setCurrentTripId] = useState<number | string | null>(null);
  const [tripPlannerKey, setTripPlannerKey] = useState(0);
  const [dashboardStats, setDashboardStats] = useState({
    totalSpending: "$0.00",
    currentTrip: "No active trip",
    agentsReady: "4 / 4",
    status: "NO PLAN"
  });

  const fetchDashboardStats = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/dashboard/stats", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDashboardStats(data);
        if (data.tripId) setCurrentTripId(data.tripId);
        if (data.currentTrip !== "No active trip") setDestination(data.currentTrip);
      }
    } catch (err) {
      console.error("Dashboard stats error:", err);
    }
  };

  useEffect(() => {
    if (token) fetchDashboardStats();
  }, [token]);

  const fetchLatestItinerary = async () => {
    try {
        const res = await fetch("http://localhost:5000/api/itinerary/latest", {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            if (data.plan) setItinerary(data.plan);
            if (data.destination) setDestination(data.destination);
        }
    } catch (err) {
        console.error("Fetch itinerary error:", err);
    }
  };

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'ai-chat', label: 'AI Concierge', icon: Sparkles },
    { id: 'itinerary', label: 'Itinerary', icon: MapIcon },
    { id: 'expenses', label: 'Expenses', icon: DollarSign },
    { id: 'packing', label: 'Packing', icon: Briefcase },
    { id: 'weather', label: 'Weather', icon: Cloud },
    { id: 'safety', label: 'Safety', icon: ShieldAlert },
    { id: 'group', label: 'Group Trip', icon: Users },
  ];

  const handlePlanningSubmit = async (prefs: any) => {
      setIsPlanning(true);
      setDestination(prefs.destination);
      setItinerary('');
      setActiveTab('itinerary');
      try {
          const response = await fetch("http://localhost:5000/api/generate-plan", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(prefs),
        });
          const data = await response.json();
          setItinerary(data.plan || "");
          if (data.id) setCurrentTripId(data.id);
          fetchDashboardStats();
      } catch (err) {
          console.error(err);
      } finally {
          setIsPlanning(false);
      }
  };

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    if (id === 'itinerary' && !itinerary) {
        fetchLatestItinerary();
    }
    // Close sidebar on mobile after navigation
    if (window.innerWidth < 1024) {
        setSidebarOpen(false);
    }
  };

  const SidebarItem = ({ 
    icon: Icon, 
    label, 
    active = false, 
    onClick, 
    danger = false,
    badge = false,
  }: { 
    icon: React.ElementType; 
    label: string; 
    active?: boolean; 
    onClick?: () => void; 
    danger?: boolean;
    badge?: boolean;
  }) => {
    const content = (
      <button
        onClick={onClick}
        className={`
          w-full flex items-center gap-3 rounded-xl transition-all duration-200 relative
          ${sidebarOpen ? 'px-3 py-2.5' : 'px-0 py-2.5 justify-center'}
          ${active 
            ? 'bg-primary/10 text-foreground' 
            : danger 
              ? 'text-muted-foreground hover:text-destructive hover:bg-destructive/10' 
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }
        `}
      >
        {active && (
          <motion.div 
            layoutId="sidebarActive"
            className="absolute left-0 w-[3px] h-5 bg-primary rounded-full"
            transition={{ type: "spring", stiffness: 350, damping: 30 }}
          />
        )}
        <div className="relative flex-shrink-0">
          <Icon className={`w-[18px] h-[18px] ${active ? 'text-primary' : ''} transition-colors`} />
          {badge && (
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full" />
          )}
        </div>
        {sidebarOpen && (
          <motion.span 
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-sm font-medium whitespace-nowrap"
          >
            {label}
          </motion.span>
        )}
      </button>
    );

    if (!sidebarOpen) {
      return (
        <Tooltip delayDuration={100}>
          <TooltipTrigger asChild>{content}</TooltipTrigger>
          <TooltipContent side="right" sideOffset={12} className="font-medium">
            {label}
          </TooltipContent>
        </Tooltip>
      );
    }

    return content;
  };

  return (
    <div className="flex h-screen bg-background text-foreground font-sans overflow-hidden transition-colors duration-300">
      
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      
      {/* ==================== SIDEBAR ==================== */}
      <aside 
        className={`
          flex flex-col bg-card border-r border-border z-50 transition-all duration-300 ease-in-out flex-shrink-0
          fixed lg:relative h-full
          ${sidebarOpen ? 'w-64 translate-x-0' : 'w-[64px] -translate-x-full lg:translate-x-0'}
        `}
      >
        <div className={`py-6 flex items-center ${sidebarOpen ? 'px-4' : 'justify-center'}`}>
           <Logo size={28} showText={sidebarOpen} />
        </div>

        <div className={`flex flex-col ${sidebarOpen ? 'px-3' : 'px-2.5'} pt-0 pb-2 gap-1`}>
          <SidebarItem 
            icon={sidebarOpen ? PanelLeftClose : PanelLeftOpen} 
            label={sidebarOpen ? "Close sidebar" : "Open sidebar"} 
            onClick={() => setSidebarOpen(!sidebarOpen)} 
          />
          <SidebarItem 
            icon={Plus} 
            label="New Trip" 
            onClick={() => { 
                setItinerary(''); 
                setCurrentTripId(null);
                setDestination('');
                setTripPlannerKey(prev => prev + 1);
                handleNavClick('new-trip'); 
            }}
          />
        </div>

        <div className={`${sidebarOpen ? 'mx-3' : 'mx-2.5'} border-t border-border`} />

        <nav className={`flex-1 flex flex-col gap-0.5 ${sidebarOpen ? 'px-3' : 'px-2.5'} py-2 overflow-y-auto no-scrollbar`}>
          {menuItems.map((item) => (
            <SidebarItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={activeTab === item.id}
              onClick={() => handleNavClick(item.id)}
            />
          ))}
        </nav>

        <div className={`flex flex-col gap-0.5 ${sidebarOpen ? 'px-3' : 'px-2.5'} pb-3`}>
          <div className="mb-1 border-t border-border" />
          <SidebarItem
            icon={theme === "light" ? Moon : Sun}
            label={theme === "light" ? "Dark Mode" : "Light Mode"}
            onClick={toggleTheme}
          />
          <SidebarItem
            icon={Download}
            label="Export Trip"
            onClick={() => {}}
            badge
          />
          <SidebarItem
            icon={LogOut}
            label="Logout"
            onClick={logout}
            danger
          />
          <div className="my-1 border-t border-border" />
          {sidebarOpen ? (
            <button className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-muted/50 transition-all">
              <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center font-bold text-primary">
                {user?.username?.[0].toUpperCase()}
              </div>
              <div className="text-left overflow-hidden">
                <p className="text-sm font-semibold truncate">{user?.username}</p>
                <p className="text-[10px] text-muted-foreground truncate uppercase font-bold tracking-tight">Active Explorer</p>
              </div>
            </button>
          ) : (
            <button 
              className="w-full flex justify-center py-2"
              onClick={() => setSidebarOpen(true)}
            >
              <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center text-xs font-bold text-primary">
                {user?.username?.[0].toUpperCase()}
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="flex-1 overflow-y-auto relative bg-background transition-colors duration-300 p-6 lg:p-8">
        
        <header className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
                <button 
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 hover:bg-muted rounded-lg"
                >
                  <Menu className="w-6 h-6 text-foreground" />
                </button>
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold mb-1" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                      {activeTab === 'overview' && 'Command Center'}
                      {activeTab === 'itinerary' && 'Trip Itinerary'}
                      {activeTab === 'expenses' && 'Expense Tracker'}
                      {activeTab === 'packing' && 'Packing Checklist'}
                      {activeTab === 'weather' && 'Weather Intelligence'}
                      {activeTab === 'safety' && 'Safety Advisories'}
                      {activeTab === 'group' && 'Group Trip'}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                      Namaste, <span className="text-primary font-semibold">{user?.username}</span>
                    </p>
                </div>
            </div>
            
            <div className="flex items-center gap-3">
                <button className="p-2 bg-muted/50 rounded-full hover:bg-muted transition-all relative">
                    <Bell className="w-[18px] h-[18px] text-muted-foreground" />
                    <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full ring-2 ring-background" />
                </button>
                <div className="hidden sm:flex items-center gap-2.5 py-1.5 px-3 bg-muted/50 rounded-xl border border-border/50">
                    <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
                        {user?.username?.[0].toUpperCase()}
                    </div>
                    <div>
                        <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-tight">Traveler</p>
                        <p className="text-sm font-semibold">{user?.username}</p>
                    </div>
                </div>
            </div>
        </header>

        <AnimatePresence mode="wait">
            {activeTab === 'overview' && (
                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="space-y-8"
                >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div className="p-6 lg:p-8 rounded-2xl bg-primary/5 border border-primary/10 shadow-sm hover:shadow-md transition-all">
                            <h3 className="text-primary font-bold uppercase tracking-widest text-[10px] mb-2 text-primary/70">Total Spending</h3>
                            <p className="text-3xl lg:text-4xl font-black flex items-baseline gap-1">
                                <span className="text-primary/70 text-xl font-bold">₹</span>
                                {dashboardStats.totalSpending.replace('$', '').replace('₹', '')}
                            </p>
                            <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-primary/60">
                                <TrendingUp className="w-4 h-4" />
                                <span>Updated real-time</span>
                            </div>
                        </div>
                        <div className="p-6 lg:p-8 rounded-2xl bg-card border border-border/50 shadow-sm relative overflow-hidden group">
                            <h3 className="text-muted-foreground font-bold uppercase tracking-widest text-[10px] mb-2">Active Trip</h3>
                            <p className="text-2xl lg:text-3xl font-bold truncate">{dashboardStats.currentTrip}</p>
                            <p className="mt-4 text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-2 text-xs uppercase tracking-tight">
                                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" /> {dashboardStats.status}
                            </p>
                        </div>
                        <div className="p-6 lg:p-8 rounded-2xl bg-muted/30 border border-border/50">
                             <h3 className="text-muted-foreground font-bold uppercase tracking-widest text-[10px] mb-3">AI Intelligence</h3>
                             <div className="flex flex-col gap-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">Agents Orchestrating</span>
                                    <span className="text-sm font-black text-primary">{dashboardStats.agentsReady}</span>
                                </div>
                                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                    <div className="h-full w-full bg-primary rounded-full transition-all duration-1000" />
                                </div>
                                <p className="text-[11px] text-muted-foreground italic font-medium">Systems are nominal</p>
                             </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="space-y-6">
                            <CardWrapper title="Quick Actions">
                                <div className="flex flex-col items-center justify-center p-8 text-center bg-primary/5 rounded-xl border border-primary/10">
                                    <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center mb-4">
                                        <Plane className="w-8 h-8 text-primary" />
                                    </div>
                                    <h3 className="text-xl font-bold mb-2">Ready for a new adventure?</h3>
                                    <p className="text-sm text-muted-foreground mb-6">Our AI agents are standing by to build your perfect custom itinerary.</p>
                                    <Button 
                                        onClick={() => handleNavClick('new-trip')}
                                        className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-12 px-8 rounded-xl"
                                    >
                                        <Sparkles className="w-4 h-4 mr-2" /> Start Planning
                                    </Button>
                                </div>
                            </CardWrapper>
                            <WeatherAlerts destination={destination} />
                        </div>
                        <div className="space-y-6">
                            <ChecklistManager tripId={currentTripId} token={token || ''} />
                            <ExpenseManager tripId={currentTripId || 1} token={token || ''} />
                        </div>
                    </div>
                </motion.div>
            )}

            {activeTab === 'new-trip' && (
                <motion.div 
                    initial={{ opacity: 0, scale: 0.98 }} 
                    animate={{ opacity: 1, scale: 1 }} 
                    className="max-w-5xl mx-auto px-4 lg:mt-6 mb-20"
                >
                    <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-6">
                        <div className="flex-1 text-center md:text-left">
                             <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-bold uppercase tracking-widest mb-4">
                                <Sparkles className="w-3 h-3" />
                                Agentic Planning Engine
                             </div>
                             <h2 className="text-3xl md:text-4xl font-bold mb-3 tracking-tight" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                                Design Your Next Journey
                             </h2>
                             <p className="text-muted-foreground max-w-lg">
                                Chat with our AI Architect. It will gather your preferences and orchestrate specialized agents to build a hyper-personalized travel experience.
                             </p>
                        </div>
                        <Button 
                            variant="outline" 
                            onClick={() => setActiveTab('overview')}
                            className="bg-background/50 hover:bg-muted border-border/50 text-xs font-bold uppercase tracking-widest px-6 h-10 rounded-xl shrink-0"
                        >
                            Back to Dashboard
                        </Button>
                    </div>
                    
                    <div className="bg-card border border-border/50 rounded-2xl shadow-2xl overflow-hidden shadow-primary/5 transition-all duration-500">

                        {isPlanning ? (
                            <div className="flex flex-col items-center justify-center py-40 px-6 text-center">
                                <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-8 relative">
                                    <div className="absolute inset-0 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" />
                                    <Sparkles className="w-10 h-10 text-primary animate-pulse" />
                                </div>
                                <h3 className="text-3xl font-bold mb-3 tracking-tight bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                                    Designing Your Journey
                                </h3>
                                <div className="w-full max-w-lg mt-4 space-y-2 text-left">
                                    <h4 className="text-[10px] font-bold uppercase tracking-widest text-primary/40 mb-4 px-2">Agent Sequence Feed</h4>
                                    <div className="space-y-1.5 min-h-[120px]">
                                        {planningLogs.length === 0 ? (
                                            <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-muted/20 animate-pulse text-[11px] font-mono text-muted-foreground italic">
                                                <div className="w-1 h-1 rounded-full bg-primary" />
                                                Establishing secure connection to agents...
                                            </div>
                                        ) : (
                                            planningLogs.slice(-6).map((log, i) => (
                                                <motion.div 
                                                    key={`${i}-${log.slice(0, 15)}`}
                                                    initial={{ opacity: 0, x: -5 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    className="flex items-start gap-3 px-3 py-2 rounded-lg bg-primary/5 border border-primary/5"
                                                >
                                                    <span className="text-[10px] font-mono text-primary/40 mt-0.5 shrink-0 select-none">{String(i + 1).padStart(2, '0')}</span>
                                                    <span className={`text-[11px] font-mono leading-relaxed ${
                                                        log.includes("Agent") ? "text-primary/90 font-bold" :
                                                        log.includes("Thought") ? "text-muted-foreground" :
                                                        "text-foreground/80"
                                                    }`}>
                                                        {log}
                                                    </span>
                                                </motion.div>
                                            ))
                                        )}
                                    </div>
                                </div>


                            </div>
                        ) : (


                            <ConversationalPlanner key={tripPlannerKey} onPlanGenerated={(prefs) => handlePlanningSubmit(prefs)} />
                        )}
                    </div>
                </motion.div>
            )}

            {activeTab === 'ai-chat' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-[calc(100vh-200px)]">
                    <ChatPanel />
                </motion.div>
            )}

            {activeTab === 'itinerary' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-[60vh]">
                    <ItineraryManager itinerary={itinerary} isPlanning={isPlanning} />
                </motion.div>
            )}

            {activeTab === 'expenses' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl mx-auto">
                    <ExpenseManager tripId={currentTripId || 1} token={token || ''} />
                </motion.div>
            )}

            {activeTab === 'packing' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto">
                    <ChecklistManager tripId={currentTripId} token={token || ''} />
                </motion.div>
            )}

            {activeTab === 'weather' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto">
                    <WeatherAlerts destination={destination} />
                </motion.div>
            )}
        </AnimatePresence>
      </main>
    </div>
  );
}
