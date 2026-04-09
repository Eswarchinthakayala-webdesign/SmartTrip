import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Navigation, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background transition-colors duration-300 relative overflow-hidden">
      <div className="absolute inset-0 hero-gradient-light pointer-events-none" />

      <div className="relative z-10 text-center px-4">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <Navigation className="w-7 h-7 text-primary" />
          <span className="text-2xl font-semibold" style={{ fontFamily: "'Lora', Georgia, serif" }}>
            SmartTrip<span className="text-primary">AI</span>
          </span>
        </div>

        <h1
          className="text-7xl font-bold text-primary mb-4"
          style={{ fontFamily: "'Lora', Georgia, serif" }}
        >
          404
        </h1>
        <p className="text-xl text-foreground font-medium mb-2">Page Not Found</p>
        <p className="text-muted-foreground mb-8 max-w-md mx-auto">
          Looks like you've wandered off the beaten path. Let's get you back on track.
        </p>
        <Link to="/">
          <Button className="rounded-full px-6 gap-2 font-medium">
            <ArrowLeft className="w-4 h-4" />
            Return Home
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
