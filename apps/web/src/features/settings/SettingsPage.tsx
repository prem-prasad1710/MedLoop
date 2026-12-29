import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { BellRing, LogOut, Monitor, Moon, Smartphone, Sun, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/date";
import { ROLE_LABELS } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import type { NotificationPreferences, User } from "@/types/api";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters").max(80, "Name is too long"),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
});

type ProfileValues = z.infer<typeof profileSchema>;

const PREF_LABELS: { key: keyof NotificationPreferences; title: string; description: string }[] = [
  { key: "expiryReminders", title: "Expiry reminders", description: "When medicines are expiring soon, have passed their recorded expiry date, or are missing expiry information." },
  { key: "collectionUpdates", title: "Collection updates", description: "When a partner is assigned, a pickup is scheduled, handover is confirmed or a disposal outcome is verified." },
  { key: "orderUpdates", title: "Order updates", description: "Prescription review, payment, dispatch and delivery updates for pharmacy orders." },
  { key: "rewardUpdates", title: "Reward updates", description: "When you earn Impact Points for responsible activity." },
];

export function SettingsPage() {
  const { user, refreshUser, logout, hasRole } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [otpSent, setOtpSent] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.fullName ?? "", phone: user?.phone ?? "" },
  });

  useEffect(() => {
    if (user) form.reset({ fullName: user.fullName, phone: user.phone });
  }, [user, form]);

  const saveProfile = useMutation({
    mutationFn: (values: ProfileValues) => api.patch<User>("/users/me", values),
    onSuccess: async () => {
      toast.success("Profile updated");
      await refreshUser();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const savePrefs = useMutation({
    mutationFn: (prefs: NotificationPreferences) => api.patch<User>("/users/me", { notificationPreferences: prefs }),
    onSuccess: async () => {
      await refreshUser();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const sendOtp = useMutation({
    mutationFn: () => api.post<{ sent: boolean; devCode?: string | null }>("/auth/resend-otp", { phone: user?.phone }),
    onSuccess: (response) => {
      setOtpSent(response.devCode ?? "sent");
      toast.success(response.devCode ? `Demo OTP: ${response.devCode}` : "Verification code sent");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const verifyOtp = useMutation({
    mutationFn: () => api.post("/auth/verify-otp", { phone: user?.phone, code: otpCode }),
    onSuccess: async () => {
      toast.success("Mobile number verified");
      setOtpSent(null);
      setOtpCode("");
      await refreshUser();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function handleSignOut() {
    await logout();
    toast.success("Signed out");
    navigate("/");
  }

  if (!user) return null;

  const prefs = user.notificationPreferences ?? { expiryReminders: true, collectionUpdates: true, orderUpdates: true, rewardUpdates: true };

  return (
    <div className="space-y-6">
      <PageHeader title="Profile & settings" description="Manage your account details, notifications and appearance." />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserIcon className="size-4 text-primary" /> Profile
            </CardTitle>
            <CardDescription>Your name and mobile number are used for communication with partners.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit((values) => saveProfile.mutate(values))} className="space-y-4" noValidate>
              <FormField label="Full name" htmlFor="settings-name" error={form.formState.errors.fullName?.message}>
                <Input id="settings-name" autoComplete="name" aria-invalid={!!form.formState.errors.fullName} {...form.register("fullName")} />
              </FormField>
              <FormField label="Mobile number" htmlFor="settings-phone" error={form.formState.errors.phone?.message}>
                <Input id="settings-phone" inputMode="numeric" autoComplete="tel" aria-invalid={!!form.formState.errors.phone} {...form.register("phone")} />
              </FormField>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">Email</span>
                <span className="font-medium">{user.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">Mobile verified</span>
                {user.phoneVerified ? <Badge tone="success">Verified</Badge> : <Badge tone="warning">Not verified</Badge>}
              </div>
              <Button type="submit" disabled={saveProfile.isPending}>
                {saveProfile.isPending ? "Saving…" : "Save profile"}
              </Button>
            </form>

            {!user.phoneVerified && (
              <div className="mt-5 space-y-3 rounded-xl border border-border bg-background/50 p-4">
                <p className="text-sm font-medium">Verify your mobile number</p>
                {otpSent ? (
                  <>
                    {otpSent !== "sent" && (
                      <Callout tone="info">Demo OTP: <span className="tabular font-semibold text-foreground">{otpSent}</span></Callout>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Input
                        value={otpCode}
                        onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6-digit code"
                        className="tabular w-40 text-center tracking-[0.3em]"
                        aria-label="OTP code"
                      />
                      <Button onClick={() => verifyOtp.mutate()} disabled={verifyOtp.isPending || otpCode.length !== 6}>
                        {verifyOtp.isPending ? "Verifying…" : "Verify"}
                      </Button>
                      <Button variant="ghost" onClick={() => sendOtp.mutate()} disabled={sendOtp.isPending}>
                        Resend
                      </Button>
                    </div>
                  </>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => sendOtp.mutate()} disabled={sendOtp.isPending}>
                    <Smartphone /> Send verification code
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          {/* Notifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BellRing className="size-4 text-primary" /> Notifications
              </CardTitle>
              <CardDescription>Choose what MedLoop tells you about. Changes are saved immediately.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {PREF_LABELS.map((pref) => (
                <div key={pref.key} className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/50 p-3.5">
                  <div>
                    <p className="text-sm font-medium">{pref.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{pref.description}</p>
                  </div>
                  <Switch
                    checked={prefs[pref.key]}
                    onCheckedChange={(checked) => savePrefs.mutate({ ...prefs, [pref.key]: checked })}
                    disabled={savePrefs.isPending}
                    aria-label={pref.title}
                  />
                </div>
              ))}
              <p className="text-xs leading-relaxed text-muted-foreground">
                MedLoop never sends reminders that suggest consuming a medicine to avoid waste. Expiry reminders are based only on the dates you record.
              </p>
            </CardContent>
          </Card>

          {/* Appearance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Monitor className="size-4 text-primary" /> Appearance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={cn("flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors", theme === "light" ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-secondary")}
                  aria-pressed={theme === "light"}
                >
                  <Sun className="size-4" /> Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={cn("flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors", theme === "dark" ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-secondary")}
                  aria-pressed={theme === "dark"}
                >
                  <Moon className="size-4" /> Dark
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Account */}
          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Roles:</span>
                {user.roles.map((role) => (
                  <Badge key={role} tone="accent">
                    {ROLE_LABELS[role] ?? role}
                  </Badge>
                ))}
              </div>
              <p className="text-muted-foreground">
                Member since <span className="font-medium text-foreground">{formatDate(user.createdAt)}</span>
              </p>
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                {hasRole("OPERATIONS_ADMIN", "SUPER_ADMIN") && (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/admin">Open admin console</Link>
                  </Button>
                )}
                {hasRole("PHARMACY_PARTNER", "PHARMACIST") && (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/partner/pharmacy">Pharmacy portal</Link>
                  </Button>
                )}
                {hasRole("DELIVERY_PARTNER") && (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/partner/delivery">Delivery portal</Link>
                  </Button>
                )}
                {hasRole("COLLECTION_PARTNER") && (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/collections">Collection portal</Link>
                  </Button>
                )}
              </div>
              {user.demo && <Callout tone="warning">This is a demo account. Its data is simulated and labelled as demo data.</Callout>}
              <Button variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={handleSignOut}>
                <LogOut /> Sign out
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
