import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import { useInView } from "@/hooks/useInView";

const plans = [
  {
    name: "Explorer",
    price: "$0",
    period: "/month",
    description: "Perfect for casual travelers planning their next getaway.",
    features: [
      "Up to 3 trips per month",
      "AI itinerary generation",
      "Basic expense tracking",
      "Weather alerts",
      "Community support",
    ],
    cta: "Start Free",
    highlighted: false,
  },
  {
    name: "Voyager",
    price: "$12",
    period: "/month",
    description: "For frequent travelers who want the full planning experience.",
    features: [
      "Unlimited trip plans",
      "Advanced AI with multi-agent planning",
      "Full expense management",
      "Smart packing checklists",
      "Real-time safety advisories",
      "Group trip collaboration",
      "Priority email support",
    ],
    cta: "Start Voyager Trial",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "For travel agencies and corporate travel management.",
    features: [
      "Everything in Voyager",
      "White-label solution",
      "API access for integrations",
      "Dedicated account manager",
      "SSO & team management",
      "Custom AI model tuning",
      "SLA & priority support",
      "Analytics dashboard",
    ],
    cta: "Contact Sales",
    highlighted: false,
  },
];

export default function Pricing() {
  const { ref, isInView } = useInView({ threshold: 0.05 });

  return (
    <section id="pricing" className="py-24 lg:py-32 bg-muted/30">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary mb-3">
            Pricing
          </p>
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight"
            style={{ fontFamily: "'Lora', Georgia, serif" }}
          >
            Plans for Every Journey
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Start free and upgrade when you're ready. No hidden fees, cancel anytime.
          </p>
        </div>

        {/* Pricing Cards */}
        <div
          ref={ref}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-start"
        >
          {plans.map((plan, index) => (
            <Card
              key={plan.name}
              className={`relative p-8 border bg-card transition-all duration-500 ${
                plan.highlighted
                  ? "ring-2 ring-primary md:scale-105 shadow-xl border-primary/20"
                  : "border-border/50 hover:shadow-lg"
              } ${
                isInView
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-8"
              }`}
              style={{
                transitionDelay: isInView ? `${index * 120}ms` : "0ms",
              }}
            >
              {/* Most Popular Badge */}
              {plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="px-4 py-1 text-xs font-semibold rounded-full">
                    Most Popular
                  </Badge>
                </div>
              )}

              {/* Plan Header */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-1">{plan.name}</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {plan.description}
                </p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight">
                    {plan.price}
                  </span>
                  {plan.period && (
                    <span className="text-muted-foreground text-sm">
                      {plan.period}
                    </span>
                  )}
                </div>
              </div>

              {/* Feature List */}
              <ul className="space-y-3 mb-8">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <Check className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" />
                    <span className="text-sm text-foreground/80">{feature}</span>
                  </li>
                ))}
              </ul>

              {/* CTA Button */}
              <Button
                className={`w-full rounded-full font-medium ${
                  plan.highlighted
                    ? "shadow-lg shadow-primary/20"
                    : ""
                }`}
                variant={plan.highlighted ? "default" : "outline"}
              >
                {plan.cta}
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
