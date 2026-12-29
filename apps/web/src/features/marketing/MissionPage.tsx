import { Link } from "react-router-dom";
import { ArrowRight, Calculator, Droplets, Leaf, Recycle, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/features/marketing/components";

export function MissionPage() {
  return (
    <>
      <PageHero
        eyebrow="Our environmental mission"
        title="Less medicine waste. Safer homes. Cleaner waterways."
        description="Every year, households throw away medicines they never finished and buy replacements they did not need. MedLoop exists to make responsible medicine management the easy option — and to measure what actually changes, honestly."
      >
        <Button asChild size="lg">
          <Link to="/register">
            Join the mission <ArrowRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/safe-collection">Safe collection</Link>
        </Button>
      </PageHero>

      <Section>
        <SectionHeading eyebrow="Three pillars" title="What we are trying to change" />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <FeatureCard icon={Trash2} title="Prevent waste before it happens">
            A clear cabinet, monthly audits and practical insights help households avoid duplicate purchases and forgotten packs.
          </FeatureCard>
          <FeatureCard icon={Droplets} title="Keep medicines out of the environment">
            Medicines thrown in the bin can reach landfills; medicines flushed down drains can enter water systems. Organised collection through authorised partners keeps them in controlled channels.
          </FeatureCard>
          <FeatureCard icon={ShieldCheck} title="Protect people at home">
            Expired and leftover medicines are a poisoning risk, especially for children. Knowing what is in your cabinet — and removing what should not be there — makes homes safer.
          </FeatureCard>
        </div>
      </Section>

      <Section muted>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Impact accounting"
              title="We only count what has been verified"
              description="It is easy to make an environmental claim. We would rather be precise about what we know and what we estimate."
            />
            <ul className="mt-6 space-y-4">
              <li className="rounded-xl border border-border bg-card p-4 shadow-card">
                <p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-primary" /> Verified handovers</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Counted only for collection requests whose final handling outcome was verified by operations. Requests, scheduled pickups and unverified handovers are excluded.</p>
              </li>
              <li className="rounded-xl border border-border bg-card p-4 shadow-card">
                <p className="flex items-center gap-2 text-sm font-semibold"><Calculator className="size-4 text-primary" /> Labelled estimates</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Waste diverted is shown as an estimate using a stated assumption (currently 12 g per unit) and is always labelled as an estimate. It is not a measured environmental outcome.</p>
              </li>
              <li className="rounded-xl border border-border bg-card p-4 shadow-card">
                <p className="flex items-center gap-2 text-sm font-semibold"><Leaf className="size-4 text-primary" /> No green claims without methodology</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">We do not claim carbon savings, collection coverage or pharmacy availability that we cannot substantiate. Our estimate methodology is pending external review.</p>
              </li>
            </ul>
          </div>
          <div className="space-y-4">
            <Callout tone="info" title="What we will never do">
              We will never reward buying more medicines than you need, consuming medicines to avoid waste, or sharing prescription medicines with others. Points are earned for responsible behaviour — audits, learning, and verified handovers.
            </Callout>
            <Callout tone="warning" title="Real coverage takes real partners">
              Environmental outcomes depend on authorised collection partners and compliant disposal facilities. Where they do not exist yet, MedLoop keeps collection disabled rather than promising a service it cannot deliver.
            </Callout>
            <Callout tone="success" title="Built for Indian households">
              MedLoop is designed around Indian regulations, pharmacy licensing, prescription requirements and biomedical waste rules — with local rules configurable by state as the network grows.
            </Callout>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm font-semibold">A realistic roadmap</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Measure the problem with your own household audit — how many medicines expired unused in the last year? That number, repeated across millions of homes, is the reason MedLoop exists.
              </p>
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link to="/register">Run your first audit</Link>
              </Button>
            </div>
          </div>
        </div>
      </Section>

      <CtaBand
        title="Responsibility, rewarded."
        description="Track your cabinet, audit it monthly, learn about medicine safety, and return eligible medicines through authorised collection where available."
      />
    </>
  );
}
