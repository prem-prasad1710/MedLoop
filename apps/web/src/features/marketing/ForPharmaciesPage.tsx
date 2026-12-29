import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, ClipboardCheck, FileCheck2, MapPin, PackageCheck, ShieldCheck, Store, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/features/marketing/components";

const VERIFICATION_STEPS = [
  { step: "01", title: "Apply with your licence details", text: "A pharmacy partner account submits the pharmacy's name, address, licence number, licence type and expiry. New profiles start as Pending." },
  { step: "02", title: "Operations reviews and verifies", text: "A MedLoop admin checks the licence details and approves, rejects or suspends the profile. Every decision is written to the audit log and the partner is notified." },
  { step: "03", title: "Catalogue goes live", text: "Only verified pharmacies appear in discovery, price comparison and search — and only verified pharmacies can receive orders." },
  { step: "04", title: "Stay compliant", text: "Changing licence details resets verification to pending. A suspended or expired licence immediately stops new orders and hides the pharmacy." },
];

export function ForPharmaciesPage() {
  return (
    <>
      <PageHero
        eyebrow="For pharmacies"
        title="Reach households who value responsible medicine use"
        description="MedLoop partner accounts give licensed pharmacies a clean catalogue, a structured prescription-review workflow, and order fulfilment tools — with verification that protects patients and your licence."
      >
        <Button asChild size="lg">
          <Link to="/contact">
            Talk to our partnerships team <ArrowRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/login">Partner sign in</Link>
        </Button>
      </PageHero>

      <Section>
        <SectionHeading eyebrow="What your pharmacy gets" title="Tools built for licensed pharmacy workflows" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={Store} title="Catalogue & stock management">
            Publish products with strength, dosage form, manufacturer, price, MRP, prescription requirement and live stock counts.
          </FeatureCard>
          <FeatureCard icon={FileCheck2} title="Prescription review queue">
            Your registered pharmacist reviews uploaded prescriptions and approves, rejects or requests clarification, with notes to the patient.
          </FeatureCard>
          <FeatureCard icon={PackageCheck} title="Order fulfilment">
            Move paid orders from processing to dispatched. Delivery is handled by verified delivery partners, or pickup from your counter.
          </FeatureCard>
          <FeatureCard icon={MapPin} title="Verified discovery">
            Verified pharmacies appear in nearby search and price comparison with their identity, hours, delivery fee and licence status.
          </FeatureCard>
          <FeatureCard icon={ClipboardCheck} title="Clear status & notifications">
            Patients see prescription and order status at every step, reducing follow-up calls to your counter.
          </FeatureCard>
          <FeatureCard icon={Truck} title="Delivery partner logistics">
            Assignments are dispatched to verified delivery partners who record pickup and proof of handover.
          </FeatureCard>
        </div>
      </Section>

      <Section muted>
        <SectionHeading eyebrow="Verification" title="How a pharmacy becomes an authorised partner" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VERIFICATION_STEPS.map((item) => (
            <div key={item.step} className="rounded-xl border border-border bg-card p-5 shadow-card">
              <span className="tabular text-sm font-semibold text-primary">{item.step}</span>
              <h3 className="mt-2 text-[15px] font-semibold">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Non-negotiables" title="What MedLoop will never ask you to do" />
            <ul className="mt-6 space-y-4">
              {[
                { icon: ShieldCheck, title: "No dispensing without verification", text: "Unverified or suspended pharmacies cannot fulfil orders — the platform rejects the order before it reaches you." },
                { icon: FileCheck2, title: "No prescription bypass", text: "Prescription-only products cannot be paid for until a registered pharmacist approves the prescription." },
                { icon: BadgeCheck, title: "No returned household medicines", text: "MedLoop never routes household-returned medicines back into pharmacy stock or lists them for sale. Returned items only flow to authorised collection and disposal." },
              ].map((item) => (
                <li key={item.title} className="flex gap-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <item.icon className="size-[18px]" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-4">
            <Callout tone="warning" title="Demonstration environment">
              In this demo build, pharmacy partners and catalogues are simulated and clearly labelled. To onboard a real pharmacy, MedLoop must complete licence verification and regulatory review for your state under the Drugs and Cosmetics Act, 1940 and Drugs Rules, 1945.
            </Callout>
            <Callout tone="info" title="Registered pharmacist required">
              Prescription review is performed by a registered pharmacist linked to your pharmacy. Pharmacy partner accounts without that role cannot approve prescriptions.
            </Callout>
            <Callout tone="info" title="Demo partner sign-in">
              Want to explore the partner portal? Sign in with the demo pharmacy account shown on the login page.
            </Callout>
          </div>
        </div>
      </Section>

      <CtaBand
        title="Bring your pharmacy onto MedLoop"
        description="Partner onboarding is reviewed by our operations team. Create an account to explore the partner portal in demo mode, or contact us to start verification."
      />
    </>
  );
}
