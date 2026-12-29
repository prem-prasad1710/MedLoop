import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Building2, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/label";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Callout } from "@/components/ui/callout";
import { PageHero, Section } from "@/features/marketing/components";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name"),
  email: z.string().trim().email("Enter a valid email address"),
  topic: z.enum(["general", "pharmacy-partner", "collection-partner", "support", "privacy"]),
  message: z.string().trim().min(10, "Please add a little more detail (at least 10 characters)").max(2000, "Message is too long"),
});

type ContactForm = z.infer<typeof contactSchema>;

const CHANNELS = [
  { icon: Mail, title: "General enquiries", text: "hello@medloop.in", note: "Questions about MedLoop, your account, or the platform." },
  { icon: Building2, title: "Pharmacy & partner onboarding", text: "partners@medloop.in", note: "Licensed pharmacies, collection partners and delivery partners." },
  { icon: ShieldCheck, title: "Privacy & data requests", text: "privacy@medloop.in", note: "Access, correction and consent withdrawal requests." },
  { icon: MessageSquare, title: "Safety concerns", text: "safety@medloop.in", note: "Report a medicine safety issue or a problem with a partner." },
];

export function ContactPage() {
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactForm>({ resolver: zodResolver(contactSchema), defaultValues: { topic: "general" } });

  async function onSubmit() {
    setSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    setSubmitting(false);
    toast.success("Message prepared — in this demo build nothing was sent to a server. Please email us directly.");
    reset({ name: "", email: "", topic: "general", message: "" });
  }

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Talk to the MedLoop team"
        description="Whether you are a household, a licensed pharmacy, a potential collection partner or a privacy officer, we would like to hear from you."
      />
      <Section className="pt-12">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
            <h2 className="text-lg font-semibold tracking-tight">Send us a message</h2>
            <p className="mt-1 text-sm text-muted-foreground">We usually respond within two working days.</p>
            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Full name" htmlFor="contact-name" error={errors.name?.message}>
                  <Input id="contact-name" autoComplete="name" placeholder="Ananya Sharma" aria-invalid={!!errors.name} {...register("name")} />
                </FormField>
                <FormField label="Email" htmlFor="contact-email" error={errors.email?.message}>
                  <Input id="contact-email" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} {...register("email")} />
                </FormField>
              </div>
              <FormField label="What is this about?" htmlFor="contact-topic" error={errors.topic?.message}>
                <Select id="contact-topic" {...register("topic")}>
                  <option value="general">General enquiry</option>
                  <option value="pharmacy-partner">Pharmacy partnership</option>
                  <option value="collection-partner">Collection partnership</option>
                  <option value="support">Account or technical support</option>
                  <option value="privacy">Privacy or data request</option>
                </Select>
              </FormField>
              <FormField label="Message" htmlFor="contact-message" error={errors.message?.message}>
                <Textarea id="contact-message" rows={5} placeholder="Tell us how we can help…" aria-invalid={!!errors.message} {...register("message")} />
              </FormField>
              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? "Sending…" : "Send message"}
              </Button>
              <p className="text-xs leading-relaxed text-muted-foreground">
                This form is part of the demo build and does not transmit your message to a server. Please email us directly instead. Do not include prescription details or medical information in messages.
              </p>
            </form>
          </div>

          <div className="space-y-4">
            {CHANNELS.map((channel) => (
              <div key={channel.title} className="flex gap-4 rounded-xl border border-border bg-card p-5 shadow-card">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <channel.icon className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{channel.title}</p>
                  <p className="mt-0.5 text-sm font-medium text-primary">{channel.text}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{channel.note}</p>
                </div>
              </div>
            ))}
            <Callout tone="warning" title="Medical emergencies">
              MedLoop does not provide medical advice or emergency services. If someone has taken too much medicine or is unwell after taking a medicine, contact your doctor or a hospital immediately.
            </Callout>
          </div>
        </div>
      </Section>
    </>
  );
}
