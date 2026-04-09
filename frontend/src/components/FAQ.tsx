import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useInView } from "@/hooks/useInView";

const faqs = [
  {
    question: "What is SmartTripAI?",
    answer:
      "SmartTripAI is an AI-powered travel planning platform that creates personalized itineraries, tracks your expenses, provides weather and safety alerts, and helps you manage every aspect of your trip — from packing lists to group coordination.",
  },
  {
    question: "How does the AI itinerary generation work?",
    answer:
      "You enter your destination, dates, budget, and interests. Our AI agents analyze thousands of data points — local events, weather forecasts, popular attractions, reviews, and more — to generate a detailed day-by-day plan tailored just for you.",
  },
  {
    question: "Is SmartTripAI free to use?",
    answer:
      "Yes! Our Explorer plan is completely free and includes up to 3 trips per month, AI itinerary generation, basic expense tracking, and weather alerts. Upgrade to Voyager for unlimited trips and premium features.",
  },
  {
    question: "Can I use SmartTripAI for group trips?",
    answer:
      "Absolutely! The Voyager plan includes group trip collaboration features. You can share itineraries, split expenses, and coordinate plans with your travel companions in real time.",
  },
  {
    question: "What destinations do you support?",
    answer:
      "SmartTripAI supports travel planning for any destination worldwide. Our AI has knowledge of attractions, restaurants, transportation, and local customs for cities and regions across all continents.",
  },
  {
    question: "Can I edit the AI-generated itinerary?",
    answer:
      "Of course! Every AI-generated plan is fully customizable. You can swap activities, adjust timings, add personal stops, and reorder your day — the plan adapts to your preferences.",
  },
  {
    question: "Is my data private and secure?",
    answer:
      "Your privacy is our priority. All data is encrypted in transit and at rest. We never share your personal travel data with third parties. Enterprise plans include additional security features like SSO and audit logging.",
  },
  {
    question: "How do I cancel or change my plan?",
    answer:
      "You can upgrade, downgrade, or cancel your subscription at any time from your account settings. Changes take effect at the next billing cycle. No cancellation fees — ever.",
  },
];

export default function FAQ() {
  const { ref, isInView } = useInView({ threshold: 0.05 });

  return (
    <section id="faq" className="py-24 lg:py-32">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary mb-3">
            FAQ
          </p>
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight"
            style={{ fontFamily: "'Lora', Georgia, serif" }}
          >
            Frequently Asked Questions
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Everything you need to know about SmartTripAI. Can't find an answer?{" "}
            <a href="#" className="text-primary hover:underline">
              Contact our team
            </a>
            .
          </p>
        </div>

        {/* Accordion */}
        <div
          ref={ref}
          className={`transition-all duration-700 ${
            isInView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <Accordion type="single" collapsible className="space-y-3">
            {faqs.map((faq, index) => (
              <AccordionItem
                key={index}
                value={`item-${index}`}
                className="border border-border/50 rounded-xl px-6 bg-card data-[state=open]:shadow-sm transition-shadow duration-200"
              >
                <AccordionTrigger className="text-left font-medium py-5 hover:no-underline text-base">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed pb-5">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}
