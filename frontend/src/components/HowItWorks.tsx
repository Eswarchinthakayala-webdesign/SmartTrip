import { useInView } from "@/hooks/useInView";
import { Globe, Sparkles, Map, Luggage } from "lucide-react";

const steps = [
  {
    icon: Globe,
    title: "Tell Us Your Dream Trip",
    description:
      "Enter your destination, travel dates, budget, and interests. Whether it's a weekend getaway or a month-long adventure — we've got you covered.",
  },
  {
    icon: Sparkles,
    title: "AI Builds Your Itinerary",
    description:
      "Our intelligent agents analyze thousands of data points — weather, events, local insights, and reviews — to craft a day-by-day plan uniquely yours.",
  },
  {
    icon: Map,
    title: "Explore & Customize",
    description:
      "Review your personalized plan in a beautiful timeline view. Swap activities, adjust timing, and add your own stops with a single click.",
  },
  {
    icon: Luggage,
    title: "Travel with Confidence",
    description:
      "Hit the road with real-time weather alerts, expense tracking, packing checklists, and safety advisories — all in one dashboard.",
  },
];

export default function HowItWorks() {
  const { ref, isInView } = useInView({ threshold: 0.05 });

  return (
    <section id="how-it-works" className="py-24 lg:py-32 bg-muted/30">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary mb-3">
            How It Works
          </p>
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight"
            style={{ fontFamily: "'Lora', Georgia, serif" }}
          >
            From Idea to Adventure
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Plan your perfect trip in minutes — not hours. Here's how
            SmartTripAI turns your travel dreams into reality.
          </p>
        </div>

        {/* Steps */}
        <div ref={ref} className="relative max-w-3xl mx-auto">
          {/* Vertical Connector Line */}
          <div className="absolute left-6 md:left-8 top-0 bottom-0 w-px bg-border" />

          <div className="space-y-12">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className={`relative flex items-start gap-6 md:gap-8 transition-all duration-600 ${
                    isInView
                      ? "opacity-100 translate-y-0"
                      : "opacity-0 translate-y-6"
                  }`}
                  style={{
                    transitionDelay: isInView ? `${index * 150}ms` : "0ms",
                  }}
                >
                  {/* Number Circle */}
                  <div className="relative z-10 flex-shrink-0 w-12 h-12 md:w-16 md:h-16 rounded-full bg-background border-2 border-primary/30 flex items-center justify-center shadow-sm">
                    <Icon className="w-5 h-5 md:w-6 md:h-6 text-primary" />
                  </div>

                  {/* Content */}
                  <div className="pt-1 md:pt-3">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xs font-bold uppercase tracking-widest text-primary/60">
                        Step {index + 1}
                      </span>
                    </div>
                    <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
                    <p className="text-muted-foreground leading-relaxed max-w-lg">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
