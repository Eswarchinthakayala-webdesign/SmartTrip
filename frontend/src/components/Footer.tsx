import { Separator } from "@/components/ui/separator";
import { Github, Twitter, Linkedin } from "lucide-react";
import { Logo } from "./Logo";

const footerLinks = {
  Product: ["Features", "Pricing", "Changelog", "Roadmap", "API Docs"],
  Travel: ["Destinations", "Trip Ideas", "Travel Guides", "Safety Tips", "Packing Lists"],
  Company: ["About", "Blog", "Careers", "Press", "Partners"],
  Legal: ["Privacy", "Terms", "Security", "Cookies"],
};

const socialLinks = [
  { icon: Github, href: "#", label: "GitHub" },
  { icon: Twitter, href: "#", label: "Twitter" },
  { icon: Linkedin, href: "#", label: "LinkedIn" },
];

export default function Footer() {
  return (
    <footer className="bg-card border-t border-border">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer */}
        <div className="py-16 grid grid-cols-2 md:grid-cols-6 gap-8">
          {/* Brand Column */}
          <div className="col-span-2">
            <a href="#" className="mb-4 inline-block">
              <Logo size={32} />
            </a>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed mb-6 mt-4">
              The AI-powered travel companion that plans smarter itineraries,
              tracks expenses, and keeps you informed — so every trip is your best trip.
            </p>
            {/* Social Links */}
            <div className="flex items-center gap-3">
              {socialLinks.map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    aria-label={social.label}
                    className="w-9 h-9 rounded-full bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-200"
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Link Columns */}
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h4 className="text-sm font-semibold mb-4">{category}</h4>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-200"
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Separator />

        {/* Bottom Bar */}
        <div className="py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} SmartTripAI. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            Crafted with ♥ for travelers everywhere.
          </p>
        </div>
      </div>
    </footer>
  );
}
