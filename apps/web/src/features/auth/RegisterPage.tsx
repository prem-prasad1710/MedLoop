import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormField } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const schema = z
  .object({
    fullName: z.string().trim().min(2, "Please enter your full name").max(80, "Name is too long"),
    email: z.string().trim().email("Enter a valid email address"),
    phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    password: z
      .string()
      .regex(/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, "Use at least 8 characters with a letter and a number"),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", phone: "", password: "", confirmPassword: "" },
  });

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      const response = await registerUser({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      toast.success("Account created — your personal cabinet is ready");
      navigate("/verify-otp", { replace: true, state: { phone: values.phone, devOtp: response.devOtp } });
    } catch (error) {
      const message = errorMessage(error);
      setServerError(message);
      toast.error(message);
    }
  }

  return (
    <div className="animate-fade-up">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Create your account</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Free for households. Your personal medicine cabinet is created automatically.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
        {serverError && <Callout tone="danger">{serverError}</Callout>}
        <FormField label="Full name" htmlFor="register-name" error={errors.fullName?.message}>
          <Input id="register-name" autoComplete="name" placeholder="Ananya Sharma" aria-invalid={!!errors.fullName} {...register("fullName")} />
        </FormField>
        <FormField label="Email" htmlFor="register-email" error={errors.email?.message}>
          <Input id="register-email" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} {...register("email")} />
        </FormField>
        <FormField label="Mobile number" htmlFor="register-phone" error={errors.phone?.message} hint="We send a one-time code to verify your number.">
          <Input id="register-phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="10-digit mobile number" aria-invalid={!!errors.phone} {...register("phone")} />
        </FormField>
        <FormField label="Password" htmlFor="register-password" error={errors.password?.message} hint="At least 8 characters with a letter and a number.">
          <Input id="register-password" type="password" autoComplete="new-password" placeholder="Create a password" aria-invalid={!!errors.password} {...register("password")} />
        </FormField>
        <FormField label="Confirm password" htmlFor="register-confirm" error={errors.confirmPassword?.message}>
          <Input id="register-confirm" type="password" autoComplete="new-password" placeholder="Repeat your password" aria-invalid={!!errors.confirmPassword} {...register("confirmPassword")} />
        </FormField>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          <UserPlus /> {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
      <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
        By creating an account you agree to our{" "}
        <Link to="/terms" className="underline underline-offset-2">Terms</Link> and{" "}
        <Link to="/privacy" className="underline underline-offset-2">Privacy Policy</Link>. Pharmacy, collection and delivery partner accounts are provisioned separately after verification.
      </p>
    </div>
  );
}
