import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  ClipboardCheck,
  HeartHandshake,
  Leaf,
  MapPin,
  PackageCheck,
  Pill,
  Recycle,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/callout";
import { StatusBadge } from "@/components/ui/status-badge";
import { CheckItem, CtaBand, Eyebrow, FeatureCard, Section, SectionHeading } from "@/features/marketing/components";
import { Reveal, StaggerGrid } from "@/features/marketing/Reveal";
import { cn } from "@/lib/utils";

const STEPS: { icon: LucideIcon; step: string; title: string; text: string }[] = [
  { icon: Pill, step: "01", title: "Record your cabinet", text: "Add medicines manually or scan the pack. Every detail is reviewed by you before it is saved." },
  { icon: BellRing, step: "02", title: "Get expiry reminders", text: "MedLoop nudges you before the recorded expiry date — and flags items with missing expiry information." },
  { icon: ClipboardCheck, step: "03", title: "Review and plan", text: "Run a household audit, spot duplicates, and decide what to use, keep, or hand over." },
  { icon: Recycle, step: "04", title: "Return responsibly", text: "Register eligible items for collection. A request is only complete after a verified handover and final outcome." },
];

const PREVIEW_MEDICINES = [
  { name: "Dolo 650 Tablet", detail: "8 tablets · Expires Sep 2027", status: "SAFE" },
  { name: "Azithral 500 Tablet", detail: "3 tablets · Expires in 20 days", status: "EXPIRING_SOON" },
  { name: "Shelcal 500", detail: "Expired 45 days ago", status: "EXPIRED" },
];

const TIMELINE_STEPS = [
  { label: "Request submitted", done: true },
  { label: "Eligibility review", done: true },
  { label: "Partner assigned", done: true },
  { label: "Collection scheduled", done: true },
  { label: "Collected — handover confirmed", done: true },
  { label: "Received by authorised facility", done: false },
  { label: "Final outcome verified", done: false },
];

const FAQS = [
  {
    question: "Is MedLoop a pharmacy or a medicine delivery company?",
    answer:
      "No. MedLoop is a medicine lifecycle platform. Medicines can only be sold by pharmacy partners whose licence has been verified by our operations team, and their listings are shown only while they remain verified. We do not hold or sell medicine stock ourselves.",
  },
  {
    question: "Can I sell, donate or exchange my unused medicines through MedLoop?",
    answer:
      "Never. MedLoop does not support peer-to-peer resale, donation, exchange or redistribution of household-returned medicines. Unused or expired medicines can only be routed to authorised collection partners where such a route is available, and they are never listed as pharmacy stock.",
  },
  {
    question: "Does a collection request mean my medicines have been disposed?",
    answer:
      "No. A collection request is a request. Items are marked collected only when an authorised partner confirms the physical handover, and the final disposal outcome appears only after an authorised facility confirms receipt and our operations team verifies the outcome.",
  },
  {
    question: "Is the scanner a replacement for reading the package?",
    answer:
      "No. Scanning uses OCR as an assistant, not as an authoritative source. You review and confirm every field before saving, and if a field — especially the expiry date — cannot be read confidently, MedLoop leaves it blank and asks you to enter it manually. It never invents a missing expiry date.",
  },
  {
    question: "Why does MedLoop say an unexpired medicine is not necessarily safe?",
    answer:
      "The recorded expiry date only tells you the period the manufacturer guarantees quality when stored as directed. Whether a medicine is right for you depends on your prescription, how it was stored and the condition of the pack. MedLoop's cabinet status reflects the date you recorded — it is not medical advice.",
  },
  {
    question: "Where is safe collection available?",
    answer:
      "Only where an authorised collection partner is available and the location is enabled. In this demo environment, collection is enabled for Karnataka only. MedLoop does not promise collection in areas where no authorised partner or compliant route exists.",
  },
];

const PREVIEW_OFFERS = [
  { pharmacy: "Sunrise Demo Pharmacy — Koramangala", price: "₹30.20", delivery: "₹25 delivery", distance: "4.1 km" },
  { pharmacy: "MedLoop Demo Pharmacy — Indiranagar", price: "₹31.50", delivery: "₹35 delivery", distance: "1.2 km" },
];

export function HomePage() {
  return (
    <>
      {/* ------------------------------------------------------------ Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="hero-mesh pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="hero-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
          <div className="animate-fade-up">
            <Eyebrow>Medicine lifecycle management for Indian households</Eyebrow>
            <h1 className="font-display mt-6 text-[38px] font-semibold leading-[1.04] tracking-tight sm:text-[52px] lg:text-[58px]">
              Give medicines a <span className="bg-gradient-to-r from-primary to-[var(--brand,#167a61)] bg-clip-text text-transparent">responsible</span> next chapter.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              MedLoop helps your household keep track of every medicine, remember expiry dates in time, and — where authorised partners are available — return unused or expired medicines safely through verified collection.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/register">
                  Create your medicine cabinet <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/how-it-works">See how it works</Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <CheckItem>Free for households</CheckItem>
              <CheckItem>No medicine resale, ever</CheckItem>
              <CheckItem>Verified pharmacy partners only</CheckItem>
            </ul>
          </div>

          {/* Product preview — static sample data, clearly labelled */}
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="marketing-image-frame animate-float-slow absolute -right-4 -top-6 z-0 hidden w-[46%] overflow-hidden rounded-2xl border border-border sm:block lg:-right-8 lg:-top-10">
              <img
                src="/marketing/hero-family-cabinet.png"
                alt="Illustration of an organized home medicine shelf"
                className="aspect-[4/3] h-full w-full object-cover"
                width={480}
                height={360}
                loading="eager"
                fetchPriority="high"
              />
            </div>
            <div className="relative z-10 rounded-2xl border border-border/80 bg-surface/95 p-4 shadow-float backdrop-blur-sm sm:ml-auto sm:max-w-[92%] sm:p-5" aria-label="Product preview with sample data">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">Sharma Family Cabinet</p>
                  <p className="text-xs text-muted-foreground">Product preview · sample data</p>
                </div>
                <DemoBadge label="Demo preview" />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <PreviewStat label="In cabinet" value="9" />
                <PreviewStat label="Expiring soon" value="2" tone="warning" />
                <PreviewStat label="Expired" value="2" tone="danger" />
              </div>

              <div className="mt-4 space-y-2">
                {PREVIEW_MEDICINES.map((medicine) => (
                  <div key={medicine.name} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                        <Pill className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{medicine.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{medicine.detail}</p>
                      </div>
                    </div>
                    <StatusBadge kind="expiry" status={medicine.status} />
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl border border-border bg-accent/50 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-accent-foreground">Safe collection · Scheduled</p>
                  <Badge tone="accent">Partner assigned</Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Pickup in 2 days with GreenLoop Demo Collection Partner. Disposal is verified only after the authorised facility confirms receipt.
                </p>
              </div>
            </div>
            <div className="animate-float-delayed absolute -bottom-5 -left-3 z-20 hidden rounded-xl border border-border bg-surface/95 px-4 py-3 shadow-float backdrop-blur-sm sm:block">
              <p className="flex items-center gap-2 text-xs font-semibold">
                <Sparkles className="size-4 text-primary" /> +50 Impact Points
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">For a verified handover — never for purchases.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Visual band */}
      <section className="border-b border-border bg-secondary/40 py-8 sm:py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="overflow-hidden rounded-2xl border border-border marketing-image-frame">
              <img
                src="/marketing/scan-medicine.png"
                alt="Scanning a medicine pack with MedLoop on a phone"
                className="aspect-[16/7] w-full object-cover sm:aspect-[16/6]"
                width={1280}
                height={480}
                loading="lazy"
              />
            </div>
            <p className="mt-4 text-center text-sm text-muted-foreground sm:text-[15px]">
              Scan, confirm, and track — every field stays under your review before it enters your household cabinet.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ Principles */}
      <Section className="py-10 sm:py-12">
        <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard icon={ShieldCheck} title="Medicine safety comes first">
            Convenience never overrides safety. We never suggest consuming a medicine to avoid waste.
          </FeatureCard>
          <FeatureCard icon={Recycle} title="No resale or redistribution">
            Household-returned medicines are never listed, sold, donated or shared with other users.
          </FeatureCard>
          <FeatureCard icon={BadgeCheck} title="Licensed pharmacies only">
            Only pharmacy partners with an admin-verified licence can fulfil orders — and they lose that ability if suspended.
          </FeatureCard>
          <FeatureCard icon={PackageCheck} title="Honest collection tracking">
            Collection requests, physical handovers and verified disposal outcomes are shown as distinct steps.
          </FeatureCard>
        </StaggerGrid>
      </Section>

      {/* ------------------------------------------------------------ How it works */}
      <Section muted>
        <Reveal>
          <SectionHeading
            align="center"
            eyebrow="How it works"
            title="From cabinet to responsible return, in four clear steps"
            description="Every step is designed to keep you in control of your household's medicines and honest about what has actually happened to them."
          />
        </Reveal>
        <StaggerGrid className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <div
              key={step.step}
              className="group relative rounded-2xl border border-border bg-card p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-float"
            >
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground transition-colors group-hover:bg-primary/15 group-hover:text-primary">
                  <step.icon className="size-5" />
                </span>
                <span className="tabular font-display text-sm font-semibold text-muted-foreground/60">{step.step}</span>
              </div>
              <h3 className="mt-4 text-[15px] font-semibold">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </StaggerGrid>
      </Section>

      {/* ------------------------------------------------------------ Medicine cabinet */}
      <Section>
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
              <MarketingPhoto
                src="/marketing/hero-family-cabinet.png"
                alt="Family medicine cabinet at home"
                className="mb-8 lg:hidden"
              />
              <SectionHeading
                eyebrow="Medicine cabinet"
                title="Know what's in your cabinet — and what needs attention"
                description="A searchable household inventory organised around expiry dates, family members and medicine categories."
              />
              <ul className="mt-6 space-y-3">
                <CheckItem>Add medicines manually or with the smart scanner — always confirmed by you.</CheckItem>
                <CheckItem>Every record gets a lifecycle passport: added, confirmed, reminded, removed, handed over, outcome recorded.</CheckItem>
                <CheckItem>Expiry categories are transparent: expired, expiring within 30 days, within recorded expiry, or expiry missing.</CheckItem>
                <CheckItem>Reminders are configurable, and never recommend consuming medicines to avoid waste.</CheckItem>
              </ul>
              <Button asChild className="mt-7" variant="outline">
                <Link to="/for-families">
                  Built for families <ArrowRight />
                </Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={120} className="space-y-5">
            <MarketingPhoto
              src="/marketing/hero-family-cabinet.png"
              alt="Family medicine cabinet at home"
              className="hidden lg:block"
            />
            <div className="rounded-2xl border border-border bg-card p-5 shadow-float">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Cabinet overview</p>
              <DemoBadge label="Sample data" />
            </div>
            <div className="mt-4 space-y-2.5">
              {[
                { label: "Expired", count: 2, tone: "danger" as const, text: "Move out of reach and register for safe collection where available." },
                { label: "Expiring within 30 days", count: 2, tone: "warning" as const, text: "Review the pack and plan ahead with your pharmacist." },
                { label: "Within recorded expiry", count: 4, tone: "success" as const, text: "Date not passed — not a guarantee of safety to consume." },
                { label: "Expiry information missing", count: 1, tone: "muted" as const, text: "Add the expiry date from the original packaging." },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                  <div>
                    <p className="text-sm font-medium">{row.label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{row.text}</p>
                  </div>
                  <Badge tone={row.tone} className="tabular shrink-0">{row.count}</Badge>
                </div>
              ))}
            </div>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* ------------------------------------------------------------ Safe collection */}
      <Section muted>
        <div className="grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
          <Reveal className="order-2 space-y-5 lg:order-1">
            <MarketingPhoto src="/marketing/safe-collection.png" alt="Authorized safe medicine collection handover" />
            <div className="rounded-2xl border border-border bg-card p-5 shadow-float">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Collection tracking</p>
              <StatusBadge kind="collection" status="COLLECTED" />
            </div>
            <ol className="mt-5 space-y-0">
              {TIMELINE_STEPS.map((step, index) => (
                <li key={step.label} className="relative flex gap-3 pb-4 last:pb-0">
                  {index < TIMELINE_STEPS.length - 1 && (
                    <span className={`absolute left-[9px] top-5 h-full w-px ${step.done ? "bg-primary/40" : "bg-border"}`} aria-hidden="true" />
                  )}
                  <span className={`relative z-10 mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${step.done ? "border-primary bg-primary" : "border-border bg-surface"}`}>
                    {step.done && <span className="size-1.5 rounded-full bg-primary-foreground" />}
                  </span>
                  <div>
                    <p className={`text-sm leading-tight ${step.done ? "font-medium" : "text-muted-foreground"}`}>{step.label}</p>
                    {index === 5 && <p className="mt-0.5 text-xs text-muted-foreground">Awaiting facility confirmation</p>}
                    {index === 6 && <p className="mt-0.5 text-xs text-muted-foreground">Shown only after operations verifies the outcome</p>}
                  </div>
                </li>
              ))}
            </ol>
            </div>
          </Reveal>

          <Reveal delay={100} className="order-1 lg:order-2">
            <div>
            <SectionHeading
              eyebrow="Safe collection"
              title="A request is not a disposal. We keep those clearly separate."
              description="MedLoop never marks medicines as disposed just because a request was submitted. Each step needs real-world confirmation."
            />
            <ul className="mt-6 space-y-3">
              <CheckItem><strong className="font-medium text-foreground">Eligibility first.</strong> Location and category rules decide what can be accepted — controlled medicines and damaged packs are excluded by default.</CheckItem>
              <CheckItem><strong className="font-medium text-foreground">Authorised partners only.</strong> Collection is offered only where a verified, authorised collection partner is available for your state.</CheckItem>
              <CheckItem><strong className="font-medium text-foreground">Verified handover.</strong> The partner confirms the physical handover, and the items enter the authorised handling pathway.</CheckItem>
              <CheckItem><strong className="font-medium text-foreground">Verified outcome.</strong> A disposal record is created only after an authorised facility confirms receipt and operations verifies the final method.</CheckItem>
            </ul>
            <Button asChild className="mt-7" variant="outline">
              <Link to="/safe-collection">
                How safe collection works <ArrowRight />
              </Link>
            </Button>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* ------------------------------------------------------------ Pharmacy network */}
      <Section>
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
            <SectionHeading
              eyebrow="Authorised pharmacy network"
              title="Order from verified pharmacies — with real price transparency"
              description="Search medicines available from licence-verified pharmacy partners, compare listings, and submit prescription medicines through a registered pharmacist review."
            />
            <ul className="mt-6 space-y-3">
              <CheckItem>Every pharmacy shows its licence verification status, delivery availability and hours.</CheckItem>
              <CheckItem>Prescription-only medicines cannot be paid for until a registered pharmacist approves your prescription.</CheckItem>
              <CheckItem>Price comparison shows the full picture — price, availability, pharmacy identity and delivery charges.</CheckItem>
              <CheckItem>Cheapest is not automatically most appropriate. Your pharmacist and doctor decide what is right for you.</CheckItem>
            </ul>
            <Button asChild className="mt-7" variant="outline">
              <Link to="/for-pharmacies">
                For pharmacy partners <ArrowRight />
              </Link>
            </Button>
            </div>
          </Reveal>

          <Reveal delay={120}>
          <div className="rounded-2xl border border-border bg-card p-5 shadow-float">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">Price comparison · Dolo 650 Tablet</p>
                <p className="text-xs text-muted-foreground">Same medicine, two verified demo pharmacies</p>
              </div>
              <DemoBadge label="Demo listings" />
            </div>
            <div className="mt-4 space-y-2.5">
              {PREVIEW_OFFERS.map((offer) => (
                <div key={offer.pharmacy} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                      <Store className="size-3.5 shrink-0 text-primary" /> {offer.pharmacy}
                    </p>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <MapPin className="size-3" /> {offer.distance} · {offer.delivery}
                    </p>
                  </div>
                  <span className="tabular shrink-0 text-base font-semibold">{offer.price}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Both pharmacies display a “Licence verified” badge. An unverified pharmacy is never shown publicly or allowed to fulfil orders.
            </p>
          </div>
          </Reveal>
        </div>
      </Section>

      {/* ------------------------------------------------------------ Family + impact */}
      <Section muted>
        <div className="grid gap-10 lg:grid-cols-2">
          <Reveal>
            <div>
            <SectionHeading
              eyebrow="Family care"
              title="One household, everyone in the loop"
              description="Share the cabinet with the people you live with, with clear permissions and consent."
            />
            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <FeatureCard icon={Users} title="Shared inventory">
                Invite family members and assign medicine records to the person they were prescribed for.
              </FeatureCard>
              <FeatureCard icon={BellRing} title="Household reminders">
                Everyone who opts in receives expiry reminders for the household cabinet.
              </FeatureCard>
              <FeatureCard icon={ClipboardCheck} title="Household medicine audit">
                A practical monthly audit: expired, expiring, missing information, and items needing review — with recommendations.
              </FeatureCard>
              <FeatureCard icon={HeartHandshake} title="Informed consent">
                Family sharing uses household permissions and recorded consent. View-only members can see but not change records.
              </FeatureCard>
            </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div>
            <SectionHeading
              eyebrow="Impact & mission"
              title="Reward responsibility — never unnecessary purchases"
              description="MedLoop Impact Points recognise the habits that reduce medicine waste and keep households safer."
            />
            <div className="mt-7 space-y-3">
              {[
                { icon: ClipboardCheck, title: "+20 Household medicine audit", text: "Once per household each month." },
                { icon: Sparkles, title: "+10 Safety learning activity", text: "For completing an article in the Medicine Safety Knowledge Centre." },
                { icon: Recycle, title: "+50 Verified collection outcome", text: "Once per collection, only after the final disposal outcome is verified." },
                { icon: Leaf, title: "Never rewarded", text: "Buying medicines, consuming medicines, sharing medicines with strangers, or unverified uploads." },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3.5 rounded-xl border border-border bg-card p-4 shadow-card">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <item.icon className="size-[18px]" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Environmental figures are shown only when supported by a documented methodology, and are always labelled as estimates.
            </p>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* ------------------------------------------------------------ FAQ */}
      <Section>
        <Reveal>
          <SectionHeading align="center" eyebrow="Questions" title="What people usually ask" />
        </Reveal>
        <Reveal delay={80}>
          <Accordion items={FAQS} className="mx-auto mt-10 max-w-3xl" />
        </Reveal>
      </Section>

      <CtaBand />
    </>
  );
}

function MarketingPhoto({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border marketing-image-frame", className)}>
      <img src={src} alt={alt} className="aspect-[4/3] w-full object-cover" width={640} height={480} loading="lazy" />
    </div>
  );
}

function PreviewStat({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "warning" | "danger" }) {
  const toneClass =
    tone === "warning" ? "text-warning-foreground bg-warning-soft" : tone === "danger" ? "text-destructive bg-destructive-soft" : "text-foreground bg-secondary";
  return (
    <div className={`rounded-xl px-3 py-2.5 ${toneClass}`}>
      <p className="tabular text-xl font-semibold leading-none">{value}</p>
      <p className="mt-1.5 text-[11px] font-medium opacity-80">{label}</p>
    </div>
  );
}
