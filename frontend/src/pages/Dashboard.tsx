import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/lib/ThemeProvider";
import { Button } from "@/components/ui/button";
import { 
  Plus, 
  Map, 
  History, 
  Settings, 
  LogOut, 
  Navigation,
  Calendar,
  Compass,
  TrendingUp,
  Sun,
  Moon
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const stats = [
    { title: "Total Trips", value: "12", icon: Map, color: "text-primary" },
    { title: "Destinations", value: "8", icon: Compass, color: "text-emerald-600 dark:text-emerald-400" },
    { title: "Upcoming", value: "2", icon: Calendar, color: "text-violet-600 dark:text-violet-400" },
    { title: "Miles Saved", value: "1.2k", icon: TrendingUp, color: "text-amber-600 dark:text-amber-400" },
  ];

  return (
    <div className="min-h-screen bg-background flex transition-colors duration-300">
      {/* Sidebar */}
      <aside className="w-64 bg-card border-r border-border hidden md:flex flex-col transition-colors duration-300">
        <div className="p-6 flex items-center gap-2">
          <Navigation className="w-7 h-7 text-primary" />
          <span className="text-xl font-bold" style={{ fontFamily: "'Lora', Georgia, serif" }}>
            SmartTrip<span className="text-primary">AI</span>
          </span>
        </div>
        
        <nav className="flex-1 px-4 py-4 space-y-1">
          <Button variant="ghost" className="w-full justify-start gap-3 bg-primary/10 text-primary font-medium">
            <Map className="w-5 h-5" />
            Dashboard
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground" onClick={() => navigate("/planner")}>
            <Plus className="w-5 h-5" />
            New Trip
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground">
            <History className="w-5 h-5" />
            History
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground">
            <Settings className="w-5 h-5" />
            Settings
          </Button>
        </nav>

        <div className="p-4 border-t border-border space-y-1">
          <Button
            variant="ghost"
            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
            onClick={toggleTheme}
          >
            {theme === "light" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            {theme === "light" ? "Dark Mode" : "Light Mode"}
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-3 text-destructive hover:bg-destructive/10" onClick={logout}>
            <LogOut className="w-5 h-5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Top Header */}
        <header className="h-16 bg-card border-b border-border px-8 flex items-center justify-between transition-colors duration-300">
          <h1 className="text-lg font-semibold">Welcome Back, {user?.username}</h1>
          <div className="flex items-center gap-4">
             <Button size="sm" onClick={() => navigate("/planner")} className="gap-2 rounded-full font-medium">
               <Plus className="w-4 h-4" /> New Plan
             </Button>
             <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-primary-foreground text-sm font-bold">
               {user?.username?.charAt(0).toUpperCase()}
             </div>
          </div>
        </header>

        <div className="p-8 space-y-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <Card key={i} className="border border-border/50 bg-card shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                      <h3 className="text-2xl font-bold mt-1">{stat.value}</h3>
                    </div>
                    <div className={`p-3 rounded-xl bg-muted/50 ${stat.color}`}>
                      <stat.icon className="w-6 h-6" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Recent Trips Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold" style={{ fontFamily: "'Lora', Georgia, serif" }}>Recent Itineraries</h2>
              <Button variant="link" className="text-primary">View All</Button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((_, i) => (
                <Card key={i} className="overflow-hidden border border-border/50 bg-card shadow-sm hover:shadow-md transition-all group cursor-pointer">
                  <div className="h-40 bg-muted relative overflow-hidden">
                    <img 
                      src={`https://images.unsplash.com/photo-150${i}216448338-b8d4dfefaf90?auto=format&fit=crop&q=80&w=400`} 
                      alt="Destination"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 right-3">
                      <div className="bg-background/90 backdrop-blur-sm px-2 py-1 rounded-md text-xs font-bold text-primary shadow-sm">
                        3 DAYS
                      </div>
                    </div>
                  </div>
                  <CardHeader className="p-4">
                    <CardTitle className="text-lg">Trip to {i === 0 ? "Paris" : i === 1 ? "Tokyo" : "New York"}</CardTitle>
                    <CardDescription>Created on Oct {10 + i}, 2026</CardDescription>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Compass className="w-4 h-4" />
                      <span>{i === 0 ? "Europe" : i === 1 ? "Asia" : "North America"}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* Recommendation Banner */}
          <div className="bg-primary rounded-2xl p-8 text-primary-foreground relative overflow-hidden">
             <div className="relative z-10 max-w-lg">
                <h3 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                  Want a surprise getaway?
                </h3>
                <p className="text-primary-foreground/80 mb-6">Let our AI suggest a hidden gem based on your past travel patterns and current budget.</p>
                <Button variant="secondary" className="rounded-full font-medium">
                  Surprise Me
                </Button>
             </div>
             <Compass className="absolute -right-8 -bottom-8 w-48 h-48 text-primary-foreground/10 rotate-12" />
          </div>
        </div>
      </main>
    </div>
  );
}
