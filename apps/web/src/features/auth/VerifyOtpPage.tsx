import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormField } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { homePathFor } from "@/components/layout/home-path";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface OtpState {
  phone?: string;
  devOtp?: string | null;
}

export function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const state = (location.state as OtpState | null) ?? {};
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(state.devOtp ?? null);
  const [busy, setBusy] = useState(false);

  if (!state.phone) return <Navigate to="/login" replace />;
  const phone = state.phone;

  async function verify() {
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code sent to your mobile number");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/verify-otp", { phone, code });
      await refreshUser();
      toast.success("Mobile number verified");
      navigate(homePathFor(user) === "/login" ? "/app" : homePathFor(user), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setError(null);
    try {
      const response = await api.post<{ sent: boolean; devCode?: string | null }>("/auth/resend-otp", { phone });
      if (response.devCode) {
        setDevCode(response.devCode);
        toast.info(`Demo OTP: ${response.devCode}`);
      } else {
        toast.success("A new code has been sent");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        <Smartphone className="size-5" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">Verify your mobile number</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        We sent a 6-digit code to <span className="font-medium text-foreground">+91 {phone}</span>. Verifying your number helps protect your household cabinet.
      </p>

      {devCode && (
        <Callout tone="info" title="Demo environment" className="mt-5">
          SMS delivery is simulated. Your code is <span className="tabular font-semibold text-foreground">{devCode}</span>.
        </Callout>
      )}

      {error && <Callout tone="danger" className="mt-5">{error}</Callout>}

      <div className="mt-6 space-y-5">
        <FormField label="6-digit code" htmlFor="otp-code" error={undefined}>
          <Input
            id="otp-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="••••••"
            className="tabular h-12 text-center text-xl tracking-[0.5em]"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(event) => {
              if (event.key === "Enter") void verify();
            }}
          />
        </FormField>
        <Button size="lg" className="w-full" onClick={verify} disabled={busy}>
          {busy ? "Verifying…" : "Verify number"}
        </Button>
        <div className="flex items-center justify-between text-sm">
          <button type="button" className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50" onClick={resend} disabled={busy}>
            Resend code
          </button>
          <Link to="/app" className="text-muted-foreground underline-offset-4 hover:underline">
            Skip for now
          </Link>
        </div>
      </div>
    </div>
  );
}
