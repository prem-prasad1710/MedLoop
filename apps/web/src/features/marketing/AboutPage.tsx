import { Link } from "react-router-dom";
import { ArrowRight, HeartHandshake, Recycle, ShieldCheck, Sparkles, Scale, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/features/marketing/components";

const PRINCIPLES = [
  { icon: ShieldCheck, title: "Medicine safety before convenience", text: "If a feature could make medicine use less safe, we don't ship it — no matter how convenient it would be." },
  { icon: Recycle, title: "No resale, donation or exchange", text: "Household-returned medicines are never listed for other users and never enter pharmacy stock." },
  { icon: Scale, title: "Licensed partners only", text: "Only appropriately licensed pharmacies can fulfil medicine orders, and only in states where they are verified." },
  { icon: HeartHandshake, title: "Authorised collection only", text: "Collection and disposal happen only through authorised channels, with each handover and outcome recorded honestly." },
  { icon: Sparkles, title: "Reward responsibility", text: "Impact Points recognise audits, learning and verified handovers — never unnecessary purchases." },
  { icon: Users, title: "Clarity about what happened", text: "Collection requests, actual handovers and verified disposal outcomes are always shown as separate stages." },
];

export function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About MedLoop"
        title="A medicine lifecycle platform built on trust"
        description="MedLoop is a consumer platform with a simple goal: make responsible medicine management the default for Indian households, while connecting licensed pharmacies and authorised collection partners in a transparent network."
      >
        <Button asChild size="lg">
          <Link to="/register">
            Get started <ArrowRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/contact">Contact the team</Link>
        </Button>
      </PageHero>

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <SectionHeading eyebrow="Why we exist" title="Household medicine waste is a quiet, everyday problem" />
            <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-muted-foreground">
              <p>
                Most homes have a drawer of half-used strips and forgotten bottles. Medicines expire unnoticed, get bought again, and eventually end up in household waste because there is no obvious alternative.
              </p>
              <p>
                MedLoop was designed to change that habit without compromising safety. We give households a clear view of what they have, help them act before expiry dates pass, and create a verified path to return eligible medicines through authorised partners.
              </p>
              <p>
                The same platform gives licensed pharmacies a credible digital channel and gives collection partners a structured workflow — so every participant in the medicine lifecycle can see the same verified record.
              </p>
            </div>
          </div>
          <div className="space-y-4">
            <Callout tone="info" title="What MedLoop is">
              A household medicine cabinet, expiry intelligence, safe collection tracking, and an authorised pharmacy marketplace — offered as a single, accessible, mobile-first service.
            </Callout>
            <Callout tone="warning" title="What MedLoop is not">
              MedLoop is not a licensed pharmacy, drug distributor or biomedical waste operator unless the appropriate authorisations have been obtained. Medicines are dispensed only by verified pharmacy partners, and collection is carried out only by authorised partners.
            </Callout>
          </div>
        </div>
      </Section>

      <Section muted>
        <SectionHeading align="center" eyebrow="Our principles" title="Six commitments that shape every feature" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PRINCIPLES.map((principle) => (
            <FeatureCard key={principle.title} icon={principle.icon} title={principle.title}>
              {principle.text}
            </FeatureCard>
          ))}
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Compliance as a product requirement"
              title="Regulatory review is part of how we build"
              description="Health and medicine products carry responsibilities that a final checklist cannot address. Our compliance work is continuous and configurable."
            />
            <ul className="mt-6 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
              {[
                "Drugs and Cosmetics Act, 1940 and Drugs Rules, 1945 — pharmacy licensing, prescription requirements and dispensing oversight.",
                "Bio-Medical Waste Management Rules, 2016 — how collected medicines are handled by authorised facilities.",
                "Applicable data protection and privacy requirements — consent, data minimisation, and private storage of prescription documents.",
                "State drug-control requirements and local collection/disposal rules — modelled as configurable eligibility rules and compliance gates.",
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-4">
            <Callout tone="info" title="Configurable compliance gates">
              Features can remain switched off in locations where authorised partners or approvals are unavailable. Super admins control these gates, and every change is audited.
            </Callout>
            <Callout tone="info" title="Partner verification is deliberate">
              A user-created account is never treated as a verified pharmacy or authorised collection partner. Verification is an explicit admin action recorded in the audit log.
            </Callout>
            <Callout tone="warning" title="This is a demonstration environment">
              Partner names, pharmacies, disposal facilities and certificates shown in this build are simulated and clearly labelled as demo data. Nothing here represents real availability.
            </Callout>
          </div>
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
