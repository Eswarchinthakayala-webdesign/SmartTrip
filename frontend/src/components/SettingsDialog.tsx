import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/use-toast";

export function SettingsDialog() {
  const [mistralKey, setMistralKey] = useState(localStorage.getItem("MISTRAL_API_KEY") || "");
  const [serpApiKey, setSerpApiKey] = useState(localStorage.getItem("SERPAPI_KEY") || "");
  const { toast } = useToast();

  const handleSave = () => {
    localStorage.setItem("MISTRAL_API_KEY", mistralKey);
    localStorage.setItem("SERPAPI_KEY", serpApiKey);
    toast({
      title: "Settings saved",
      description: "Your API keys have been saved successfully.",
    });
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon">
          <Settings className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Configure your API keys for the travel planner.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="mistral-key">Mistral API Key</Label>
            <Input
              id="mistral-key"
              type="password"
              value={mistralKey}
              onChange={(e) => setMistralKey(e.target.value)}
              placeholder="Enter your Mistral API key"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="serpapi-key">SerpAPI Key</Label>
            <Input
              id="serpapi-key"
              type="password"
              value={serpApiKey}
              onChange={(e) => setSerpApiKey(e.target.value)}
              placeholder="Enter your SerpAPI key"
            />
          </div>
          <Button onClick={handleSave} className="w-full">
            Save Settings
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
