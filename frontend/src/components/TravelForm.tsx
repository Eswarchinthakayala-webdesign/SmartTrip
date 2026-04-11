import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { TravelPreferences } from "@/lib/ai";

interface TravelFormProps {
  onSubmit: (preferences: TravelPreferences) => void;
  isLoading: boolean;
}

export function TravelForm({ onSubmit, isLoading }: TravelFormProps) {
  const [preferences, setPreferences] = useState<TravelPreferences>({
    source: "",
    destination: "",
    startDate: "",
    endDate: "",
    budget: "",
    travelers: 1,
    interests: "",
    includeTransportation: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(preferences);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 animate-fade-in-up">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 rounded-2xl border border-border/50 bg-muted/20">
        <div className="space-y-2">
          <Label htmlFor="source" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Source Location</Label>
          <Input
            id="source"
            required
            value={preferences.source}
            onChange={(e) =>
              setPreferences({ ...preferences, source: e.target.value })
            }
            placeholder="e.g., New York"
            className="bg-background border-border/50 rounded-lg h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="destination" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Destination</Label>
          <Input
            id="destination"
            required
            value={preferences.destination}
            onChange={(e) =>
              setPreferences({ ...preferences, destination: e.target.value })
            }
            placeholder="e.g., Paris"
            className="bg-background border-border/50 rounded-lg h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="startDate" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Start Date</Label>
          <Input
            id="startDate"
            type="date"
            required
            value={preferences.startDate}
            onChange={(e) =>
              setPreferences({ ...preferences, startDate: e.target.value })
            }
            className="bg-background border-border/50 rounded-lg h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="endDate" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">End Date</Label>
          <Input
            id="endDate"
            type="date"
            required
            value={preferences.endDate}
            onChange={(e) =>
              setPreferences({ ...preferences, endDate: e.target.value })
            }
            className="bg-background border-border/50 rounded-lg h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="budget" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Budget</Label>
          <Input
            id="budget"
            required
            value={preferences.budget}
            onChange={(e) =>
              setPreferences({ ...preferences, budget: e.target.value })
            }
            placeholder="e.g., $5000"
            className="bg-background border-border/50 rounded-lg h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="travelers" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Number of Travelers</Label>
          <Input
            id="travelers"
            type="number"
            min="1"
            required
            value={preferences.travelers}
            onChange={(e) =>
              setPreferences({
                ...preferences,
                travelers: parseInt(e.target.value),
              })
            }
            className="bg-background border-border/50 rounded-lg h-10"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="interests" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Interests & Preferences</Label>
        <Textarea
          id="interests"
          required
          value={preferences.interests}
          onChange={(e) =>
            setPreferences({ ...preferences, interests: e.target.value })
          }
          placeholder="e.g., historical sites, local cuisine, outdoor activities"
          className="h-24 bg-background border-border/50 rounded-xl p-4 focus:ring-primary/20"
        />
      </div>
      <div className="flex items-center space-x-2 bg-muted/10 p-4 rounded-xl border border-border/30">
        <Checkbox
          id="includeTransportation"
          checked={preferences.includeTransportation}
          onCheckedChange={(checked) =>
            setPreferences({
              ...preferences,
              includeTransportation: checked as boolean,
            })
          }
          className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
        />
        <Label
          htmlFor="includeTransportation"
          className="text-xs font-semibold text-muted-foreground cursor-pointer"
        >
          Include transportation details
        </Label>
      </div>
      <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-12 rounded-xl shadow-lg shadow-primary/10 tracking-wide" disabled={isLoading}>
        {isLoading ? "Generating Plan..." : "ORCHESTRATE MY TRIP"}
      </Button>
    </form>
  );
}
