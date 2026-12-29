import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { api, errorMessage } from "@/lib/api";
import { usePrimaryHousehold } from "@/lib/hooks";
import {
  MedicineFormFields,
  emptyMedicineValues,
  medicineSchema,
  medicineToFormValues,
  toMedicinePayload,
  type MedicineFormValues,
} from "@/features/medicines/medicine-form";
import type { Medicine } from "@/types/api";

export function AddMedicinePage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { household, isLoading: householdLoading } = usePrimaryHousehold();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<MedicineFormValues>({
    resolver: zodResolver(medicineSchema),
    defaultValues: emptyMedicineValues(),
  });

  const existing = useQuery({
    queryKey: ["medicine", id],
    queryFn: () => api.get<Medicine>(`/medicines/${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing.data) {
      form.reset(medicineToFormValues(existing.data));
    }
  }, [existing.data, form]);

  const save = useMutation({
    mutationFn: (payload: ReturnType<typeof toMedicinePayload>) =>
      isEdit ? api.put<Medicine>(`/medicines/${id}`, payload) : api.post<Medicine>("/medicines", payload),
    onSuccess: (saved) => {
      toast.success(isEdit ? "Medicine updated" : "Medicine added to your cabinet");
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["medicine", saved.id] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["expiry-summary"] });
      navigate(`/app/medicines/${saved.id}`);
    },
    onError: (error) => {
      const message = errorMessage(error);
      setServerError(message);
      toast.error(message);
    },
  });

  function onSubmit(values: MedicineFormValues) {
    setServerError(null);
    save.mutate(toMedicinePayload(values, { householdId: household?.id }));
  }

  if (householdLoading || (isEdit && existing.isLoading)) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <LoadingList rows={3} />
      </div>
    );
  }
  if (isEdit && existing.isError) {
    return <ErrorState error={existing.error} onRetry={() => existing.refetch()} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to={isEdit ? `/app/medicines/${id}` : "/app/medicines"}>
          <ArrowLeft /> {isEdit ? "Back to medicine" : "Back to cabinet"}
        </Link>
      </Button>

      <PageHeader
        title={isEdit ? "Edit medicine" : "Add a medicine"}
        description={
          isEdit
            ? "Update the details recorded for this medicine. Changes are logged in its lifecycle passport."
            : "Record what you have at home. You can add optional details later."
        }
      />

      <Callout tone="info" title="Expiry dates are yours to confirm">
        MedLoop reminds you using the expiry date you record — it never assumes a medicine is safe to consume. If you cannot find the expiry date on the pack, leave it blank. Everything stays in your household cabinet.
      </Callout>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Medicine details</CardTitle>
            <CardDescription>Fields marked optional can be filled from the package when you have it handy.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {serverError && <Callout tone="danger">{serverError}</Callout>}
            <MedicineFormFields form={form} members={household?.members ?? []} idPrefix={isEdit ? "edit-medicine" : "add-medicine"} />
            <div className="flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" type="button">
                <Link to={isEdit ? `/app/medicines/${id}` : "/app/medicines"}>Cancel</Link>
              </Button>
              <Button type="submit" disabled={save.isPending}>
                <Save /> {save.isPending ? "Saving…" : isEdit ? "Save changes" : "Add to cabinet"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
