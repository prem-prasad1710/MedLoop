import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { FormField } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { homePathFor } from "@/components/layout/home-path";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePublicConfig } from "@/lib/hooks";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: config } = usePublicConfig();
  const [serverError, setServerError] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      const response = await login(values.email, values.password);
      toast.success(`Welcome back, ${response.user.fullName.split(" ")[0]}`);
      navigate(from || homePathFor(response.user), { replace: true });
    } catch (error) {
      const message = errorMessage(error);
      setServerError(message);
      toast.error(message);
    }
  }

  function fillDemo(email: string, password: string) {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
  }

  return (
    <div className="animate-fade-up">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Welcome back</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sign in to manage your household's medicines.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
        {serverError && <Callout tone="danger">{serverError}</Callout>}
        <FormField label="Email" htmlFor="login-email" error={errors.email?.message}>
          <Input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} {...register("email")} />
        </FormField>
        <FormField label="Password" htmlFor="login-password" error={errors.password?.message}>
          <Input id="login-password" type="password" autoComplete="current-password" placeholder="Your password" aria-invalid={!!errors.password} {...register("password")} />
        </FormField>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          <LogIn /> {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to MedLoop?{" "}
        <Link to="/register" className="font-medium text-primary underline-offset-4 hover:underline">
          Create a free account
        </Link>
      </p>

      {config?.demoMode && config.demoAccounts.length > 0 && (
        <div className="mt-8 rounded-xl border border-warning/30 bg-warning-soft/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">Try a demo account</p>
            <DemoBadge />
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Demo accounts cover each role. Click one to fill the form — the environment uses simulated partners and pharmacies.
          </p>
          <div className="mt-3 space-y-1.5">
            {config.demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => fillDemo(account.email, account.password)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2 text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{account.role}</span>
                  <span className="block truncate text-xs text-muted-foreground">{account.email}</span>
                </span>
                <span className="shrink-0 text-xs font-medium text-primary">Use</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
