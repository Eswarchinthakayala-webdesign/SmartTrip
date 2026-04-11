import { useState } from "react";
import { TravelForm } from "@/components/TravelForm";
import { TravelItinerary } from "@/components/TravelItinerary";
import { generateTravelPlan, TravelPreferences } from "@/lib/ai";
import { useToast } from "@/components/ui/use-toast";
import { SettingsDialog } from "@/components/SettingsDialog";
import { useAuth } from "@/context/AuthContext";
import { Navigation, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/ThemeProvider";
import { Sun, Moon } from "lucide-react";

const Index = () => {
  const [itinerary, setItinerary] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { token } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleSubmit = async (preferences: TravelPreferences) => {
    setIsLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/generate-plan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ preferences }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate plan");
      }

      const data = await response.json();
      setItinerary(data.plan);
      toast({
        title: "Success!",
        description: "Your travel plan has been generated.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate travel plan. Please check if backend is running.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background transition-colors duration-300">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="container flex items-center justify-between h-16 px-4">
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors group">
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              <span className="text-sm font-medium hidden sm:inline">Dashboard</span>
            </Link>
            <div className="h-6 w-px bg-border" />
            <div className="flex items-center gap-2">
              <Navigation className="w-5 h-5 text-primary" />
              <span className="font-semibold" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                SmartTrip<span className="text-primary">AI</span>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="rounded-full w-9 h-9 text-muted-foreground hover:text-foreground"
            >
              {theme === "light" ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
            </Button>
            <SettingsDialog />
          </div>
        </div>
      </header>

      <div className="container py-12">
        <div className="max-w-3xl mx-auto">
          <h1
            className="text-3xl sm:text-4xl font-bold text-foreground mb-2"
            style={{ fontFamily: "'Lora', Georgia, serif" }}
          >
            AI Travel Planner
          </h1>
          <p className="text-muted-foreground mb-8">
            Tell us about your dream trip and let AI craft the perfect itinerary.
          </p>
          <div className="bg-card border border-border/50 rounded-2xl p-6 sm:p-8 shadow-sm">
            <TravelForm onSubmit={handleSubmit} isLoading={isLoading} />
          </div>
          <TravelItinerary itinerary={itinerary} />
        </div>
      </div>
    </div>
  );
};

export default Index;
