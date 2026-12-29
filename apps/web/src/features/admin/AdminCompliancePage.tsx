import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/date";
import type { ComplianceConfig } from "@/types/api";

const GATES: { key: keyof Pick<ComplianceConfig, "collectionEnabled" | "pharmacyOrdersEnabled" | "rewardsEnabled" | "ocrEnabled" | "prescriptionEnforcementEnabled">; title: string; description: string }[] = [
  { key: "collectionEnabled", title: "Safe collection", description: "Master switch for collection requests. Turn off when no authorised partner or compliant route is available." },
  { key: "pharmacyOrdersEnabled", title: "Pharmacy ordering", description: "Allow customers to place orders with verified pharmacy partners." },
  { key: "rewardsEnabled", title: "Impact Points & rewards", description: "Award points and allow redemptions. Points are never awarded for purchases in any configuration." },
  { key: "ocrEnabled", title: "Medicine scanner (OCR)", description: "Allow package scanning. OCR is an assistant only — it never creates records without user confirmation." },
  { key: "prescriptionEnforcementEnabled", title: "Prescription review gate", description: "Require registered pharmacist approval before prescription-only orders can be paid. Keep enabled in all production regions." },
];

export function AdminCompliancePage() {
  const { hasRole } = useAuth();
  const isSuper = hasRole("SUPER_ADMIN");
  const queryClient = useQueryClient();
  const compliance = useQuery({ queryKey: ["admin-compliance"], queryFn: () => api.get<ComplianceConfig>("/admin/compliance") });

  const [form, setForm] = useState<ComplianceConfig | null>(null);
  const [statesText, setStatesText] = useState("");

  useEffect(() => {
    if (compliance.data) {
      setForm(compliance.data);
      setStatesText(compliance.data.collectionEnabledStates.join(", "));
    }
  }, [compliance.data]);

  const save = useMutation({
    mutationFn: () => {
      if (!form) throw new Error("Compliance configuration not loaded");
      return api.put<ComplianceConfig>("/admin/compliance", {
        collectionEnabled: form.collectionEnabled,
        collectionEnabledStates: statesText.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean),
        pharmacyOrdersEnabled: form.pharmacyOrdersEnabled,
        rewardsEnabled: form.rewardsEnabled,
        ocrEnabled: form.ocrEnabled,
        prescriptionEnforcementEnabled: form.prescriptionEnforcementEnabled,
      });
    },
    onSuccess: (saved) => {
      toast.success("Compliance gates updated — change recorded in the audit log");
      setForm(saved);
      setStatesText(saved.collectionEnabledStates.join(", "));
      queryClient.invalidateQueries({ queryKey: ["admin-compliance"] });
      queryClient.invalidateQueries({ queryKey: ["public-config"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance gates"
        description="Configurable switches that keep features disabled in locations where authorised partners or approvals are not available."
      />

      {!isSuper && (
        <Callout tone="warning" title="View only">
          Only a super admin can change compliance gates. You can review the current configuration here.
        </Callout>
      )}

      {compliance.isLoading && <LoadingList rows={4} />}
      {compliance.isError && <ErrorState error={compliance.error} onRetry={() => compliance.refetch()} />}

      {form && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" /> Feature gates
              </CardTitle>
              <CardDescription>
                Demo mode: {form.demoMode ? "on — partner, pharmacy and disposal data are simulated and labelled" : "off"}
                {form.updatedAt ? ` · last updated ${formatDateTime(form.updatedAt)}${form.updatedBy ? ` by ${form.updatedBy}` : ""}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {GATES.map((gate) => (
                <div key={gate.key} className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/50 p-4">
                  <div>
                    <p className="text-sm font-medium">{gate.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{gate.description}</p>
                  </div>
                  <Switch
                    checked={form[gate.key]}
                    disabled={!isSuper}
                    onCheckedChange={(checked) => setForm({ ...form, [gate.key]: checked })}
                    aria-label={gate.title}
                  />
                </div>
              ))}
              <FormField
                label="States enabled for safe collection"
                htmlFor="enabled-states"
                hint="Comma-separated Indian state names, e.g. KARNATAKA, MAHARASHTRA. Collection requests from other states are declined with a clear explanation."
              >
                <Input id="enabled-states" value={statesText} onChange={(event) => setStatesText(event.target.value)} disabled={!isSuper} placeholder="KARNATAKA" />
              </FormField>
              {isSuper && (
                <Button onClick={() => save.mutate()} disabled={save.isPending}>
                  <Save /> {save.isPending ? "Saving…" : "Save compliance gates"}
                </Button>
              )}
            </CardContent>
          </Card>

          <Callout tone="info" title="Why these gates exist">
            Treat compliance as a product requirement. Collection, pharmacy ordering and rewards should stay disabled in regions until authorised partners, licences and regulatory review are in place. Every change here is written to the audit log with your identity.
          </Callout>
        </>
      )}
    </div>
  );
}
