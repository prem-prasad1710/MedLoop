import { Link } from "react-router-dom";
import { ArrowRight, BellRing, ClipboardCheck, HeartHandshake, Recycle, ScanLine, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/features/marketing/components";

export function ForFamiliesPage() {
  return (
    <>
      <PageHero
        eyebrow="For individuals & families"
        title="A household medicine cabinet that finally makes sense"
        description="Most homes have a drawer or box of medicines — some needed, some forgotten, some long expired. MedLoop turns that into a clear, shared record your whole household can trust."
      >
        <Button asChild size="lg">
          <Link to="/register">
            Start your household cabinet <ArrowRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/learn">Read the safety library</Link>
        </Button>
      </PageHero>

      <Section>
        <SectionHeading
          eyebrow="What you get"
          title="Practical tools for real households"
          description="Designed for the way families actually use medicines — prescriptions for different people, half-finished strips, and packs bought “just in case”."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={ScanLine} title="Add medicines in seconds">
            Type the details manually or scan the pack. You confirm everything before it is saved — including the expiry date.
          </FeatureCard>
          <FeatureCard icon={BellRing} title="Expiry reminders that help">
            Reminders before the recorded expiry date, when it has passed, and when expiry information is missing. Configure what you want to receive.
          </FeatureCard>
          <FeatureCard icon={ClipboardCheck} title="Household medicine audit">
            A monthly snapshot: total medicines, expired, expiring soon, missing information, items needing review, and collection eligibility — with practical recommendations.
          </FeatureCard>
          <FeatureCard icon={Users} title="Family care mode">
            Invite the people you live with, assign each medicine to the family member it belongs to, and keep one shared inventory.
          </FeatureCard>
          <FeatureCard icon={Recycle} title="Safe collection, honestly tracked">
            Register unused or expired medicines where collection is available and follow every step to a verified outcome.
          </FeatureCard>
          <FeatureCard icon={Sparkles} title="Impact Points for good habits">
            Earn points for audits, learning and verified handovers. Never for buying or consuming medicines.
          </FeatureCard>
        </div>
      </Section>

      <Section muted>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Family care mode" title="Sharing without losing privacy" />
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              A household has one owner and a set of members with clear permissions. You decide who can change records and who can only view them. Personal data stays protected by household permissions and explicit consent.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                { role: "Admin", text: "Manages the household, invites or removes members, manages all medicines." },
                { role: "Member", text: "Adds and edits medicines and requests collection." },
                { role: "Viewer", text: "Sees the shared cabinet but cannot change anything." },
              ].map((row) => (
                <li key={row.role} className="flex gap-3 rounded-xl border border-border bg-card p-4 shadow-card">
                  <span className="flex h-7 shrink-0 items-center rounded-full bg-accent px-3 text-xs font-semibold text-accent-foreground">{row.role}</span>
                  <span className="text-muted-foreground">{row.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-4">
            <FeatureCard icon={HeartHandshake} title="Consent is recorded">
              When you opt in to family sharing, your consent is recorded with a timestamp and scope. You can withdraw it at any time.
            </FeatureCard>
            <FeatureCard icon={ShieldCheck} title="No medicine is ever resold or shared outside your home">
              MedLoop does not allow peer-to-peer resale, donation, exchange or redistribution of household-returned medicines — there is no feature for it, by design.
            </FeatureCard>
            <FeatureCard icon={BellRing} title="We never tell you to consume medicine to avoid waste">
              Reminders help you plan. They never recommend taking a medicine you no longer need or one that has expired.
            </FeatureCard>
          </div>
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
