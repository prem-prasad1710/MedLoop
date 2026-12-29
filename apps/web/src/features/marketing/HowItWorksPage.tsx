import { Link } from "react-router-dom";
import {
  ArrowRight,
  BellRing,
  ClipboardCheck,
  PackageCheck,
  Pill,
  Recycle,
  ShieldCheck,
  Store,
  Truck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CheckItem, CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/features/marketing/components";

const CONSUMER_STEPS = [
  {
    icon: Users,
    title: "Create your household",
    text: "Every new account gets a personal medicine cabinet. Invite family members later — as admins, members or view-only viewers.",
  },
  {
    icon: Pill,
    title: "Record medicines",
    text: "Add name, strength, quantity, category and expiry date manually, or scan the pack. Scanned values are always reviewed and confirmed by you before saving.",
  },
  {
    icon: BellRing,
    title: "Get timely reminders",
    text: "MedLoop reminds you when a medicine is within 30 days of its recorded expiry date, has passed it, or is missing expiry information. You choose which reminders to receive.",
  },
  {
    icon: ClipboardCheck,
    title: "Review your cabinet",
    text: "Run a monthly household audit that counts expired, expiring and missing-information items, and lists practical recommendations.",
  },
  {
    icon: Recycle,
    title: "Request safe collection",
    text: "Select eligible items, enter quantity and condition, and confirm your pickup address. Eligibility is checked against location and category rules before a partner is assigned.",
  },
  {
    icon: PackageCheck,
    title: "Track to a verified outcome",
    text: "Follow the timeline from request to partner assignment, scheduling, handover, facility receipt, and finally the verified disposal outcome.",
  },
];

export function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="How MedLoop works"
        title="A medicine lifecycle you can actually follow"
        description="MedLoop connects four things that usually live in separate places: your household cabinet, expiry reminders, authorised pharmacy ordering, and safe collection of medicines you no longer need."
      >
        <Button asChild size="lg">
          <Link to="/register">
            Create your cabinet <ArrowRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/safe-collection">Safe collection process</Link>
        </Button>
      </PageHero>

      <Section>
        <SectionHeading
          eyebrow="For households"
          title="Six steps, each with a clear purpose"
          description="Nothing is hidden behind a single vague status. Each step leaves a record you can see in your medicine's lifecycle passport and your collection timeline."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CONSUMER_STEPS.map((step, index) => (
            <div key={step.title} className="rounded-xl border border-border bg-card p-5 shadow-card">
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <step.icon className="size-5" />
                </span>
                <span className="tabular text-sm font-semibold text-muted-foreground/60">{String(index + 1).padStart(2, "0")}</span>
              </div>
              <h3 className="mt-4 text-[15px] font-semibold">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section muted>
        <SectionHeading
          eyebrow="The scanner"
          title="OCR assists. You decide."
          description="The smart scanner is built so that it can never silently fill in facts you did not verify."
        />
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <ul className="space-y-3">
              <CheckItem>Every extraction is shown to you for review before a medicine record is created.</CheckItem>
              <CheckItem>A field read with low confidence is discarded and you are asked to type it in manually.</CheckItem>
              <CheckItem>If the expiry date is missing or unreadable, the field stays blank. MedLoop never guesses or invents an expiry date.</CheckItem>
              <CheckItem>The demo environment uses a clearly labelled stub OCR provider, not a real vision service.</CheckItem>
            </ul>
            <Button asChild variant="outline">
              <Link to="/learn">Medicine safety knowledge centre <ArrowRight /></Link>
            </Button>
          </div>
          <Callout tone="warning" title="A note on expiry dates">
            MedLoop treats the expiry date you record as information from the package — not a medical judgement. An unexpired date does not mean a medicine is safe for you to take. Always follow your prescription, the storage instructions, and ask a pharmacist if you are unsure.
          </Callout>
        </div>
      </Section>

      <Section>
        <SectionHeading
          eyebrow="For pharmacies & partners"
          title="Verified partners, clearly separated roles"
          description="A user-created account is never treated as a verified pharmacy or authorised partner. Verification is an explicit, audited admin action."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard icon={Store} title="Pharmacy partner">
            Manages the pharmacy profile, licence details, catalogue and stock. Cannot fulfil orders until verified by MedLoop operations.
          </FeatureCard>
          <FeatureCard icon={ShieldCheck} title="Registered pharmacist">
            Reviews every prescription for their pharmacy — approving, rejecting, or asking for clarification — before an order can be paid for.
          </FeatureCard>
          <FeatureCard icon={Truck} title="Delivery partner">
            Handles logistics only: accepting assignments, updating delivery status and recording proof of handover. Never decides medicine eligibility.
          </FeatureCard>
          <FeatureCard icon={Recycle} title="Collection partner">
            Handles authorised collection assignments: scheduling pickups, confirming handovers and recording facility receipt.
          </FeatureCard>
        </div>
        <Callout className="mt-8" tone="info">
          Operations and super admins approve and suspend partners, monitor collections and orders, verify disposal outcomes, and control compliance gates that keep features switched off where partners or approvals are unavailable.
        </Callout>
      </Section>

      <Section muted>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Orders & prescriptions" title="From cart to doorstep, with a pharmacist in the loop" />
            <ol className="mt-6 space-y-4">
              {[
                { step: "1", text: "Choose products from a verified pharmacy and add them to your cart." },
                { step: "2", text: "If any item is prescription-only, upload a prescription. The order waits for a registered pharmacist at that pharmacy to review it." },
                { step: "3", text: "Only after approval can you pay. If clarification is requested, upload a clearer prescription — the order stays blocked until approved." },
                { step: "4", text: "The pharmacy prepares and dispatches the order; a delivery partner records pickup, delivery and proof of handover." },
              ].map((item) => (
                <li key={item.step} className="flex gap-3.5">
                  <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{item.step}</span>
                  <p className="pt-0.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-4">
            <Callout tone="info" title="Prescriptions are stored privately">
              Prescription files are saved in private storage. They are never exposed on a public URL and can only be viewed by you, the reviewing pharmacist at the pharmacy you ordered from, or an operations admin.
            </Callout>
            <Callout tone="info" title="No automatic substitutions">
              MedLoop will not swap the medicine your doctor prescribed for something else without pharmacist review and your consent where required.
            </Callout>
            <Callout tone="warning" title="Cheapest is not always most appropriate">
              Price comparison helps you see the full cost from verified pharmacies. It is not a recommendation about which medicine to take.
            </Callout>
          </div>
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
