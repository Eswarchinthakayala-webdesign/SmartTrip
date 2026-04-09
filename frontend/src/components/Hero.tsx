import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Plane } from "lucide-react";
import { useInView } from "@/hooks/useInView";
import { useNavigate } from "react-router-dom";

export default function Hero() {
  const { ref, isInView } = useInView({ threshold: 0.1 });
  const navigate = useNavigate();

  return (
    <section
      id="hero"
      className="relative min-h-screen flex items-center justify-center overflow-hidden hero-gradient-light"
    >
      {/* Decorative floating elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-[10%] w-64 h-64 rounded-full bg-primary/5 blur-3xl animate-float" />
        <div className="absolute bottom-1/4 right-[10%] w-80 h-80 rounded-full bg-primary/3 blur-3xl animate-float-delayed" />
        <div className="absolute top-1/3 right-[30%] w-40 h-40 rounded-full bg-primary/4 blur-2xl animate-float" style={{ animationDelay: "1s" }} />
      </div>

      <div
        ref={ref}
        className={`relative z-10 max-w-4xl mx-auto px-4 sm:px-6 text-center pt-24 pb-16 transition-all duration-700 ${
          isInView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        }`}
      >
        {/* Beta Badge */}
        <div className="inline-flex mb-6">
          <Badge
            variant="outline"
            className="px-4 py-1.5 text-sm font-medium border-primary/30 text-primary bg-primary/5 rounded-full gap-1.5"
          >
            <Plane className="w-3.5 h-3.5" />
            AI-Powered Travel Planning
          </Badge>
        </div>

        {/* Headline */}
        <h1
          className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-[1.1] tracking-tight mb-6"
          style={{ fontFamily: "'Lora', Georgia, serif" }}
        >
          Plan Smarter,{" "}
          <span className="relative">
            <span className="relative z-10 text-primary">Travel Better</span>
            <span className="absolute bottom-1 left-0 right-0 h-3 bg-primary/10 rounded-sm -z-0" />
          </span>
          <span className="text-primary">.</span>
        </h1>

        {/* Subtext */}
        <p className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto mb-10 leading-relaxed">
          SmartTripAI creates personalized itineraries, tracks expenses, and
          delivers real-time travel intelligence — so you can focus on the journey.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button
            id="hero-cta-primary"
            size="lg"
            className="rounded-full px-8 py-6 text-base font-semibold shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 group"
            onClick={() => navigate("/register")}
          >
            Start Planning Free
            <ArrowRight className="ml-2 w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Button>
          <Button
            id="hero-cta-secondary"
            variant="outline"
            size="lg"
            className="rounded-full px-8 py-6 text-base font-medium hover:bg-muted/50 transition-all duration-200"
            onClick={() => navigate("/login")}
          >
            Sign In
          </Button>
        </div>

        {/* Social Proof */}
        <div className="mt-16 flex flex-col items-center gap-3">
          <div className="flex -space-x-2">
            {[
              "bg-amber-200 dark:bg-amber-800",
              "bg-orange-200 dark:bg-orange-800",
              "bg-yellow-200 dark:bg-yellow-800",
              "bg-rose-200 dark:bg-rose-800",
              "bg-emerald-200 dark:bg-emerald-800",
            ].map((color, i) => (
              <div
                key={i}
                className={`w-8 h-8 rounded-full ${color} border-2 border-background flex items-center justify-center text-[10px] font-bold text-foreground/60`}
              >
                {String.fromCharCode(65 + i)}
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Trusted by <span className="font-semibold text-foreground">2,400+</span> travelers worldwide
          </p>
        </div>
      </div>
    </section>
  );
}
