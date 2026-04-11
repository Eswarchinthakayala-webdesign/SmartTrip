import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNavigate, Link } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Navigation, ArrowLeft } from "lucide-react";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: username, email, password }),
      });
      const data = await response.json();
      if (response.ok) {
        toast({ title: "Registration successful", description: "You can now log in." });
        navigate("/login");
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      toast({ title: "Registration failed", description: error instanceof Error ? error.message : "Error registering", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background transition-colors duration-300 relative overflow-hidden">
      {/* Gradient background */}
      <div className="absolute inset-0 hero-gradient-light pointer-events-none" />

      <div className="relative z-10 w-full max-w-md px-4">
        {/* Back to home */}
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to home
        </Link>

        <div className="bg-card border border-border/50 rounded-2xl shadow-xl p-8">
          {/* Logo */}
          <div className="flex items-center justify-center gap-2 mb-2">
            <Navigation className="w-6 h-6 text-primary" />
            <span className="text-xl font-semibold" style={{ fontFamily: "'Lora', Georgia, serif" }}>
              SmartTrip<span className="text-primary">AI</span>
            </span>
          </div>

          <h2
            className="text-2xl font-bold text-center mb-2"
            style={{ fontFamily: "'Lora', Georgia, serif" }}
          >
            Create Your Account
          </h2>
          <p className="text-sm text-muted-foreground text-center mb-8">
            Join SmartTripAI and start planning your next adventure
          </p>

          <form onSubmit={handleRegister} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="username" className="text-sm font-medium">Username</Label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="Traveler001"
                className="bg-background border-border focus:ring-primary"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="bg-background border-border focus:ring-primary"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="bg-background border-border focus:ring-primary"
              />
            </div>
            <Button type="submit" className="w-full rounded-full font-medium" disabled={isLoading}>
              {isLoading ? "Creating account..." : "Create Account"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="text-primary font-semibold hover:underline">
              Log in now
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
