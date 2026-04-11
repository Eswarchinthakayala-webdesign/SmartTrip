import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Sparkles, MapPin, DollarSign } from "lucide-react";
import { useInView } from "@/hooks/useInView";

const features = [
  {
    icon: Sparkles,
    title: "AI-Powered Itineraries",
    description:
      "Describe your dream trip and our AI agents craft personalized, day-by-day itineraries tailored to your interests, budget, and pace.",
  },
  {
    icon: MapPin,
    title: "Destination Intelligence",
    description:
      "Get real-time weather alerts, safety advisories, local tips, and hidden gem recommendations — all powered by live data and smart analysis.",
  },
  {
    icon: DollarSign,
    title: "Expense Tracking",
    description:
      "Track every spend category from flights to street food. Visualize your budget in real time and never overshoot your travel budget again.",
  },
];

export default function Features() {
  const { ref, isInView } = useInView({ threshold: 0.1 });

  return (
    <section id="features" className="py-24 lg:py-32">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary mb-3">
            Core Features
          </p>
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight"
            style={{ fontFamily: "'Lora', Georgia, serif" }}
          >
            Everything You Need to Travel Smart
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            From AI-generated plans to live expense tracking — SmartTripAI 
            handles the logistics so you can enjoy the adventure.
          </p>
        </div>

        {/* Feature Cards */}
        <div ref={ref} className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                className={`group border border-border/50 bg-card hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-default ${
                  isInView
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-8"
                }`}
                style={{
                  transitionDelay: isInView ? `${index * 120}ms` : "0ms",
                }}
              >
                <CardHeader className="p-8">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5 group-hover:bg-primary/15 transition-colors duration-300">
                    <Icon className="w-6 h-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl font-semibold mb-3">
                    {feature.title}
                  </CardTitle>
                  <CardDescription className="text-base leading-relaxed text-muted-foreground">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
