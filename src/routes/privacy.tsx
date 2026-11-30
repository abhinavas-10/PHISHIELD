import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy — PHISHIELD" },
      {
        name: "description",
        content: "How PHISHIELD handles submitted URLs: scan inputs and storage.",
      },
      { property: "og:title", content: "Privacy — PHISHIELD" },
      { property: "og:description", content: "PHISHIELD's approach to URL data, retention and tracking." },
    ],
  }),
  component: PrivacyPage,
});

const SECTIONS = [
  {
    title: "What we process",
    copy: "Only the URL you submit and technical metadata required to analyze it. Scans do not require an account.",
  },
  {
    title: "Retention",
    copy: "The API saves scan results and a URL with query parameters and fragments removed. URLs in older records may contain more detail. The public history page shows sample entries.",
  },
  {
    title: "Tracking",
    copy: "Avoid submitting URLs with secrets in their paths. The scanner sends the complete submitted URL to the prediction API for analysis.",
  },
];

function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8 lg:py-24">
      <PageHeader eyebrow="Privacy" title="Minimal by default." />
      <div className="mt-12 space-y-10">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-base font-medium">{section.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{section.copy}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
