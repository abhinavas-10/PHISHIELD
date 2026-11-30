import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FeatureGrid } from "@/components/FeatureGrid";
import { HeroVisual } from "@/components/HeroVisual";
import { HowItWorks } from "@/components/HowItWorks";
import { ScanResultCard } from "@/components/ScanResult";
import { URLScanner } from "@/components/URLScanner";
import type { ScanResult } from "@/lib/scan";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "PHISHIELD ? Phishing URL Scanner" },
    { name: "description", content: "Get a phishing assessment from the structure of a URL, without visiting it." },
  ] }),
  component: Home,
});

function Home() {
  const [result, setResult] = useState<ScanResult | null>(null);
  return (
    <>
      <section className="relative isolate overflow-hidden border-b">
        <div aria-hidden="true" className="hero-aurora pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="grid-backdrop pointer-events-none absolute inset-0 -z-10" />
        <div className="relative mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-24">
          <div className="rise-in">
            <h1 className="max-w-xl text-5xl font-semibold leading-[1.06] sm:text-6xl lg:text-7xl">
              Check a link <span className="text-primary">before you click.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Get a phishing assessment, a risk score, and a breakdown of the patterns found in a URL.
            </p>
            <div className="mt-8 max-w-xl"><URLScanner onResult={setResult} /></div>
          </div>
          <div className="hidden lg:block"><HeroVisual /></div>
        </div>
      </section>
      {result && <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-8"><ScanResultCard result={result} title="Latest scan" /></div>}
      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
        <h2 className="text-3xl font-semibold sm:text-4xl">What the scanner checks</h2>
        <div className="mt-7"><FeatureGrid /></div>
      </section>
      <section className="border-y bg-surface/50">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <h2 className="mb-6 text-3xl font-semibold">How it works</h2>
          <HowItWorks />
        </div>
      </section>
    </>
  );
}
