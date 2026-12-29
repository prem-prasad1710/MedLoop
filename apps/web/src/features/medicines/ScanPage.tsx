import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Camera, CheckCircle2, ImagePlus, RotateCcw, ScanLine, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage } from "@/lib/api";
import { isoToMonthInput } from "@/lib/date";
import { usePrimaryHousehold } from "@/lib/hooks";
import {
  MedicineFormFields,
  emptyMedicineValues,
  medicineSchema,
  toMedicinePayload,
  type MedicineFormValues,
} from "@/features/medicines/medicine-form";
import type { Medicine, ScanResult } from "@/types/api";

function valuesFromScan(result: ScanResult, fallbackCategory: MedicineFormValues["category"]): MedicineFormValues {
  const base = emptyMedicineValues(fallbackCategory);
  const extracted = result.extracted;
  if (!extracted) return base;
  return {
    ...base,
    name: extracted.name ?? "",
    brand: extracted.brand ?? "",
    manufacturer: extracted.manufacturer ?? "",
    strength: extracted.strength ?? "",
    dosageForm: extracted.dosageForm ?? "",
    batchNumber: extracted.batchNumber ?? "",
    manufacturingMonth: extracted.manufacturingDate ? isoToMonthInput(extracted.manufacturingDate) : "",
    expiryMonth: extracted.expiryDate ? isoToMonthInput(extracted.expiryDate) : "",
    prescriptionRequired: extracted.prescriptionRequired === null ? "unknown" : extracted.prescriptionRequired ? "yes" : "no",
    detailsConfirmed: true,
  };
}

export function ScanPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { household } = usePrimaryHousehold();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const form = useForm<MedicineFormValues>({
    resolver: zodResolver(medicineSchema),
    defaultValues: emptyMedicineValues(),
  });
  const expiryMonth = form.watch("expiryMonth");

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function chooseFile(selected: File | null) {
    if (!selected) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(selected.type)) {
      toast.error("Upload a JPG, PNG or WEBP image");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      toast.error("Choose an image smaller than 10 MB");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setResult(null);
    setScanError(null);
    setConfirmError(null);
  }

  async function runScan() {
    if (!file) {
      fileInput.current?.click();
      return;
    }
    setScanning(true);
    setScanError(null);
    setConfirmError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await api.upload<ScanResult>("/medicines/scan", formData);
      setResult(response);
      form.reset(valuesFromScan(response, "ANALGESIC"));
    } catch (error) {
      const message = errorMessage(error);
      setScanError(message);
      toast.error(message);
    } finally {
      setScanning(false);
    }
  }

  function resetAll() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    setScanError(null);
    setConfirmError(null);
    form.reset(emptyMedicineValues());
    if (fileInput.current) fileInput.current.value = "";
  }

  const confirm = useMutation({
    mutationFn: (values: MedicineFormValues) => {
      const payload = toMedicinePayload(values, { householdId: household?.id, detailsConfirmed: true });
      if (result?.extracted) {
        return api.post<Medicine>(`/medicines/scan/${result.scanId}/confirm`, payload);
      }
      return api.post<Medicine>("/medicines", payload);
    },
    onSuccess: (medicine) => {
      toast.success(`${medicine.name} added to your cabinet`);
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["expiry-summary"] });
      navigate(`/app/medicines/${medicine.id}`);
    },
    onError: (error) => {
      const message = errorMessage(error);
      setConfirmError(message);
      toast.error(message);
    },
  });

  function onSubmit(values: MedicineFormValues) {
    if (!result) {
      toast.error("Scan the package first, or enter the details manually");
      return;
    }
    confirm.mutate(values);
  }

  const reviewReady = !!result;
  const failedScan = result?.status === "FAILED" && !result.extracted;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Scan Medicine"
        description="Photograph or upload the medicine package. OCR helps fill the form — you review and confirm every detail before saving."
      />

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        {/* Upload + preview */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>1 · Upload the package</CardTitle>
              <CardDescription>JPG, PNG or WEBP up to 10 MB. A clear photo of the front and expiry side works best.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="sr-only"
                onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                aria-label="Upload medicine package image"
              />
              {previewUrl ? (
                <div className="overflow-hidden rounded-xl border border-border bg-secondary/50">
                  <img src={previewUrl} alt="Medicine package preview" className="max-h-72 w-full object-contain" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-10 text-center transition-colors hover:border-primary/50 hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <ImagePlus className="size-5" />
                  </span>
                  <span className="text-sm font-medium">Tap to photograph or choose an image</span>
                  <span className="text-xs text-muted-foreground">The image is used only for this scan</span>
                </button>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={runScan} disabled={scanning || !file} className="flex-1">
                  {scanning ? <Spinner className="text-primary-foreground" /> : <ScanLine />}
                  {scanning ? "Reading the package…" : result ? "Scan again" : "Extract details"}
                </Button>
                {file && (
                  <Button variant="outline" onClick={() => fileInput.current?.click()}>
                    <Camera /> Change image
                  </Button>
                )}
                {result && (
                  <Button variant="ghost" onClick={resetAll}>
                    <RotateCcw /> Start over
                  </Button>
                )}
              </div>
              {scanError && <Callout tone="danger">{scanError}</Callout>}
              {result?.demo && (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <Sparkles className="mt-0.5 size-3.5 shrink-0 text-warning" />
                  <span>
                    <span className="font-medium text-foreground">Demo OCR provider ({result.provider}).</span> In this environment the scan returns sample readings rather than analysing your photo. In production this connects to a pluggable OCR provider.
                  </span>
                </p>
              )}
            </CardContent>
          </Card>

          <Callout tone="info" title="How the scanner keeps you safe">
            Low-confidence readings are discarded, not guessed. If the expiry date is not clearly found, it stays blank and you enter it yourself from the pack. Nothing is saved until you confirm.
          </Callout>
        </div>

        {/* Review form */}
        <Card>
          <CardHeader>
            <CardTitle>2 · Review and confirm</CardTitle>
            <CardDescription>
              {reviewReady ? "Check every field against the package. Edit anything that looks wrong." : "Extracted details will appear here for you to review."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!result && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 py-14 text-center">
                <ScanLine className="size-8 text-muted-foreground/60" />
                <p className="mt-3 text-sm font-medium">No scan yet</p>
                <p className="mt-1 max-w-xs text-sm text-muted-foreground">Upload an image of the medicine pack and tap “Extract details”.</p>
              </div>
            )}

            {result && (
              <div className="space-y-5">
                {result.status === "NEEDS_REVIEW" && (
                  <Callout tone="warning" title="Review every field before saving">
                    {result.message}
                  </Callout>
                )}
                {result.status === "LOW_CONFIDENCE" && (
                  <Callout tone="danger" title="The image was hard to read">
                    {result.message}
                  </Callout>
                )}
                {failedScan && (
                  <Callout tone="danger" title="We couldn't read this image">
                    {result.message}
                  </Callout>
                )}
                {result.warnings.length > 0 && (
                  <div className="rounded-xl border border-warning/30 bg-warning-soft/60 p-3.5">
                    <p className="flex items-center gap-2 text-sm font-semibold text-warning-foreground">
                      <ShieldAlert className="size-4" /> Needs your attention
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-foreground/80">
                      {result.warnings.map((warning) => (
                        <li key={warning} className="flex gap-2">
                          <span className="mt-1.5 size-1 shrink-0 rounded-full bg-warning-foreground" />
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.extracted && (
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className="size-3.5 text-primary" />
                    Overall reading confidence: <span className="tabular font-semibold text-foreground">{Math.round(result.extracted.overallConfidence * 100)}%</span>
                    {result.demo && <DemoBadge label="Demo reading" />}
                  </p>
                )}

                <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-6">
                  {!expiryMonth && (
                    <Callout tone="warning" title="Expiry date missing">
                      No expiry date was detected. Please enter it manually from the original packaging — MedLoop will never guess it for you. You can also save without it; the medicine will show as “Expiry missing”.
                    </Callout>
                  )}
                  {confirmError && <Callout tone="danger">{confirmError}</Callout>}
                  <MedicineFormFields form={form} members={household?.members ?? []} idPrefix="scan-medicine" />
                  <div className="border-t border-border pt-5">
                    <Button type="submit" size="lg" className="w-full" disabled={confirm.isPending}>
                      <CheckCircle2 /> {confirm.isPending ? "Saving…" : failedScan ? "Add manually to cabinet" : "Confirm details & add to cabinet"}
                    </Button>
                    <p className="mt-2 text-center text-xs text-muted-foreground">
                      By confirming, you verify that these details match the package.
                    </p>
                  </div>
                </form>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
