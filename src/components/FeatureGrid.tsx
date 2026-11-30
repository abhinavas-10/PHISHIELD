import { Fingerprint, Globe, Lock, ListX, ScanLine, EyeOff } from "lucide-react";
import { FeatureCard } from "./FeatureCard";

export const FEATURES = [
  {
    icon: ScanLine,
    title: "URL Intelligence",
    description: "Check URL length, character patterns and other lexical signals.",
  },
  {
    icon: Globe,
    title: "Domain Analysis",
    description: "Inspect the hostname, estimated subdomain count and use of literal IPs.",
  },
  {
    icon: Lock,
    title: "HTTPS Scheme",
    description: "Identify whether the URL starts with HTTPS.",
  },
  {
    icon: ListX,
    title: "Keyword Matches",
    description: "Highlight URL keywords the scanner recognizes as potentially suspicious.",
  },
  {
    icon: Fingerprint,
    title: "Phishing Detection",
    description: "Use the trained classifier to estimate phishing risk from the URL text.",
  },
  {
    icon: EyeOff,
    title: "Redacted History",
    description: "New scan records omit query parameters and fragments.",
  },
];

export function FeatureGrid() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {FEATURES.map((feature) => (
        <FeatureCard key={feature.title} {...feature} />
      ))}
    </div>
  );
}
