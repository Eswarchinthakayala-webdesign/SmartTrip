import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useInView } from "@/hooks/useInView";
import { Quote } from "lucide-react";

const testimonials = [
  {
    quote:
      "SmartTripAI planned my entire 2-week Japan trip in minutes. The itinerary was so detailed — it even suggested the best ramen shops near each station. Absolute game changer.",
    name: "Sarah Chen",
    role: "Solo Traveler, Tokyo",
    initials: "SC",
    color: "bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200",
  },
  {
    quote:
      "The expense tracker saved our group trip to Barcelona. We split costs perfectly and stayed under budget. The real-time weather alerts were a lifesaver too.",
    name: "Marcus Rivera",
    role: "Group Trip Organizer",
    initials: "MR",
    color: "bg-orange-200 dark:bg-orange-800 text-orange-800 dark:text-orange-200",
  },
  {
    quote:
      "As a travel blogger, I've tried dozens of planning tools. SmartTripAI is the only one that truly understands context — it adapts to your pace, interests, and even dietary needs.",
    name: "Aiko Tanaka",
    role: "Travel Blogger & Creator",
    initials: "AT",
    color: "bg-rose-200 dark:bg-rose-800 text-rose-800 dark:text-rose-200",
  },
];

export default function Testimonials() {
  const { ref, isInView } = useInView({ threshold: 0.1 });

  return (
    <section id="testimonials" className="py-24 lg:py-32">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary mb-3">
            Testimonials
          </p>
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight"
            style={{ fontFamily: "'Lora', Georgia, serif" }}
          >
            Loved by Travelers
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            See what adventurers around the world are saying about SmartTripAI.
          </p>
        </div>

        {/* Testimonial Cards */}
        <div ref={ref} className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {testimonials.map((testimonial, index) => (
            <Card
              key={testimonial.name}
              className={`p-8 border border-border/50 bg-card hover:shadow-lg transition-all duration-300 ${
                isInView
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-8"
              }`}
              style={{
                transitionDelay: isInView ? `${index * 120}ms` : "0ms",
              }}
            >
              {/* Quote Icon */}
              <Quote className="w-8 h-8 text-primary/20 mb-4" />

              {/* Quote Text */}
              <p className="text-foreground/90 leading-relaxed italic mb-6">
                "{testimonial.quote}"
              </p>

              <Separator className="mb-5" />

              {/* Author */}
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${testimonial.color}`}
                >
                  {testimonial.initials}
                </div>
                <div>
                  <p className="text-sm font-semibold">{testimonial.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {testimonial.role}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
