import { Link } from "react-router-dom";
import { ArrowRight, Building2, CheckCircle2, ClipboardList, HandHeart, MapPin, PackageCheck, Recycle, ShieldAlert, Truck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/features/marketing/components";

const STEPS = [
  { icon: ClipboardList, title: "1 · You select medicines", text: "Choose records from your cabinet, enter the quantity you are handing over and describe the condition of each pack." },
  { icon: CheckCircle2, title: "2 · Eligibility is checked", text: "MedLoop checks your location and each medicine's category against configurable collection rules. Excluded items are refused up front." },
  { icon: HandHeart, title: "3 · A partner is assigned", text: "If an authorised collection partner is available for your state, your request is assigned to them. If not, it waits — we don't promise collection we can't deliver." },
  { icon: Truck, title: "4 · Handover is confirmed", text: "The partner schedules a pickup and confirms the physical handover. Only then do the items leave your cabinet." },
  { icon: Building2, title: "5 · Facility receipt", text: "The partner records that an authorised facility has received the items. This is still not disposal." },
  { icon: Recycle, title: "6 · Final outcome verified", text: "Operations records and verifies the final handling method. Your timeline and impact profile update, and eligible Impact Points are awarded once." },
];

export function SafeCollectionInfoPage() {
  return (
    <>
      <PageHero
        eyebrow="Safe collection"
        title="Medicines shouldn't end up in a landfill or a drain"
        description="Safe collection gives unused and expired household medicines a responsible next chapter through authorised partners. MedLoop is honest about what is available today and what still needs confirmation."
      >
        <Button asChild size="lg">
          <Link to="/register">
            Register medicines for collection <ArrowRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/learn">Why disposal matters</Link>
        </Button>
      </PageHero>

      <Section>
        <SectionHeading
          eyebrow="The process"
          title="Six clear stages — and only the last one is disposal"
          description="Every stage is timestamped in your collection timeline. Submitting a request is the beginning of the process, never the end."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((step) => (
            <FeatureCard key={step.title} icon={step.icon} title={step.title}>
              {step.text}
            </FeatureCard>
          ))}
        </div>
      </Section>

      <Section muted>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Eligibility" title="What can be collected" />
            <ul className="mt-6 space-y-3">
              <li className="flex gap-3 rounded-xl border border-border bg-card p-4 shadow-card">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">Most household medicines</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Tablets, capsules, syrups and other household medicines in categories enabled for your state — sealed or opened, unused or expired.</p>
                </div>
              </li>
              <li className="flex gap-3 rounded-xl border border-border bg-card p-4 shadow-card">
                <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div>
                  <p className="text-sm font-semibold">Controlled medicines — not accepted</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Controlled substances need a licensed route and are not accepted through standard household collection. A pharmacist or hospital take-back point can advise.</p>
                </div>
              </li>
              <li className="flex gap-3 rounded-xl border border-border bg-card p-4 shadow-card">
                <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning-foreground" />
                <div>
                  <p className="text-sm font-semibold">Damaged or leaking packs — excluded by default</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">These need special handling. Sealing them in a separate bag helps protect handlers, but standard collection may not accept them.</p>
                </div>
              </li>
            </ul>
          </div>
          <div className="space-y-4">
            <Callout tone="info" title="Collection availability">
              Safe collection is enabled only for states where an authorised partner is available. In this demo environment, Karnataka is enabled with a demo collection partner. Requests for other states are declined with a clear explanation.
            </Callout>
            <Callout tone="info" title="Pack it safely at home">
              Keep medicines in their original packaging, double-bag liquids and bottles, and store them out of reach of children until the pickup is complete.
            </Callout>
            <Callout tone="warning" title="No resale or redistribution">
              Medicines handed over for collection are never resold, donated or redistributed to other users. They enter an authorised handling pathway only.
            </Callout>
          </div>
        </div>
      </Section>

      <Section>
        <div className="grid gap-8 lg:grid-cols-3">
          <FeatureCard icon={MapPin} title="Location-aware">
            Eligibility rules are configurable by state and medicine category, so a category accepted in one place is not automatically accepted everywhere.
          </FeatureCard>
          <FeatureCard icon={PackageCheck} title="Proof and transparency">
            Your timeline records the partner, scheduled slot, handover confirmation, facility receipt and the verified final handling method.
          </FeatureCard>
          <FeatureCard icon={Recycle} title="Environmental responsibility">
            Proper collection keeps active pharmaceutical ingredients out of municipal waste and water systems. We report estimates only with a documented methodology and clear labels.
          </FeatureCard>
        </div>
      </Section>

      <CtaBand
        title="Clear a drawer responsibly."
        description="Add your household medicines, review what has expired, and register eligible items for safe collection where a partner is available."
      />
    </>
  );
}
