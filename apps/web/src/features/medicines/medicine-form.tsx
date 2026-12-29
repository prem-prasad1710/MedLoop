import { z } from "zod";
import type { FieldErrors, UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/ui/label";
import { Input, Select, Textarea } from "@/components/ui/input";
import { MEDICINE_CATEGORIES, MEDICINE_UNITS, CATEGORY_LABELS } from "@/lib/format";
import { isoToMonthInput, monthInputToIsoLastDay } from "@/lib/date";
import type { HouseholdMember, Medicine, MedicineCategory, MedicinePayload } from "@/types/api";

export const MEDICINE_CATEGORY_VALUES = MEDICINE_CATEGORIES.map((c) => c.value) as [MedicineCategory, ...MedicineCategory[]];

export const DOSAGE_FORMS = ["TABLET", "CAPSULE", "SYRUP", "SUSPENSION", "INJECTION", "CREAM", "OINTMENT", "DROPS", "INHALER", "SACHET", "POWDER", "OTHER"];

export const medicineSchema = z
  .object({
    name: z.string().trim().min(1, "Medicine name is required").max(120, "Name is too long"),
    brand: z.string().trim().max(80, "Brand is too long").optional(),
    manufacturer: z.string().trim().max(120, "Manufacturer is too long").optional(),
    strength: z.string().trim().max(40, "Strength is too long").optional(),
    dosageForm: z.string().trim().max(40, "Dosage form is too long").optional(),
    batchNumber: z.string().trim().max(60, "Batch number is too long").optional(),
    manufacturingMonth: z.string().optional(),
    expiryMonth: z.string().optional(),
    quantity: z.coerce
      .number({ invalid_type_error: "Enter a quantity" })
      .int("Enter a whole number")
      .min(1, "Quantity must be at least 1")
      .max(10000, "Quantity is too large"),
    unit: z.string().min(1, "Choose a unit"),
    category: z.enum(MEDICINE_CATEGORY_VALUES, { errorMap: () => ({ message: "Choose a category" }) }),
    prescriptionRequired: z.enum(["unknown", "yes", "no"]),
    assignedMemberId: z.string().optional(),
    storageNotes: z.string().trim().max(300, "Storage notes are too long").optional(),
    notes: z.string().trim().max(500, "Notes are too long").optional(),
    detailsConfirmed: z.boolean().optional(),
  })
  .refine(
    (values) => {
      const mfg = monthInputToIsoLastDay(values.manufacturingMonth);
      const exp = monthInputToIsoLastDay(values.expiryMonth);
      if (mfg && exp) return exp >= mfg;
      return true;
    },
    { path: ["expiryMonth"], message: "Expiry date cannot be before the manufacturing date" },
  );

export type MedicineFormValues = z.infer<typeof medicineSchema>;

export function emptyMedicineValues(category: MedicineCategory = "ANALGESIC"): MedicineFormValues {
  return {
    name: "",
    brand: "",
    manufacturer: "",
    strength: "",
    dosageForm: "",
    batchNumber: "",
    manufacturingMonth: "",
    expiryMonth: "",
    quantity: 1,
    unit: "tablets",
    category,
    prescriptionRequired: "unknown",
    assignedMemberId: "",
    storageNotes: "",
    notes: "",
    detailsConfirmed: true,
  };
}

export function medicineToFormValues(medicine: Medicine): MedicineFormValues {
  return {
    name: medicine.name,
    brand: medicine.brand ?? "",
    manufacturer: medicine.manufacturer ?? "",
    strength: medicine.strength ?? "",
    dosageForm: medicine.dosageForm ?? "",
    batchNumber: medicine.batchNumber ?? "",
    manufacturingMonth: isoToMonthInput(medicine.manufacturingDate),
    expiryMonth: isoToMonthInput(medicine.expiryDate),
    quantity: medicine.quantity,
    unit: medicine.unit || "units",
    category: medicine.category,
    prescriptionRequired: medicine.prescriptionRequired === null ? "unknown" : medicine.prescriptionRequired ? "yes" : "no",
    assignedMemberId: medicine.assignedMemberId ?? "",
    storageNotes: medicine.storageNotes ?? "",
    notes: medicine.notes ?? "",
    detailsConfirmed: medicine.detailsConfirmed,
  };
}

function blankToNull(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function toMedicinePayload(values: MedicineFormValues, options?: { householdId?: string; detailsConfirmed?: boolean }): MedicinePayload {
  return {
    householdId: options?.householdId,
    name: values.name.trim(),
    brand: blankToNull(values.brand),
    manufacturer: blankToNull(values.manufacturer),
    strength: blankToNull(values.strength),
    dosageForm: blankToNull(values.dosageForm),
    batchNumber: blankToNull(values.batchNumber),
    manufacturingDate: monthInputToIsoLastDay(values.manufacturingMonth),
    expiryDate: monthInputToIsoLastDay(values.expiryMonth),
    quantity: values.quantity,
    unit: values.unit || "units",
    category: values.category,
    prescriptionRequired: values.prescriptionRequired === "unknown" ? null : values.prescriptionRequired === "yes",
    storageNotes: blankToNull(values.storageNotes),
    notes: blankToNull(values.notes),
    assignedMemberId: blankToNull(values.assignedMemberId),
    detailsConfirmed: options?.detailsConfirmed ?? values.detailsConfirmed ?? true,
  };
}

interface MedicineFormFieldsProps {
  form: UseFormReturn<MedicineFormValues>;
  members: HouseholdMember[];
  idPrefix?: string;
}

/** Shared medicine fields used by Add, Edit and scanner confirmation forms. Assumes a FormProvider or explicit form prop. */
export function MedicineFormFields({ form, members, idPrefix = "medicine" }: MedicineFormFieldsProps) {
  const { register, formState } = form;
  const errors = formState.errors as FieldErrors<MedicineFormValues>;
  const activeMembers = members.filter((member) => member.status === "ACTIVE");

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Medicine name" htmlFor={`${idPrefix}-name`} error={errors.name?.message} className="sm:col-span-2">
          <Input id={`${idPrefix}-name`} placeholder="e.g. Dolo 650 Tablet" aria-invalid={!!errors.name} {...register("name")} />
        </FormField>
        <FormField label="Brand" htmlFor={`${idPrefix}-brand`} error={errors.brand?.message} optional>
          <Input id={`${idPrefix}-brand`} placeholder="e.g. Dolo" aria-invalid={!!errors.brand} {...register("brand")} />
        </FormField>
        <FormField label="Manufacturer" htmlFor={`${idPrefix}-manufacturer`} error={errors.manufacturer?.message} optional>
          <Input id={`${idPrefix}-manufacturer`} placeholder="e.g. Micro Labs Ltd" aria-invalid={!!errors.manufacturer} {...register("manufacturer")} />
        </FormField>
        <FormField label="Strength" htmlFor={`${idPrefix}-strength`} error={errors.strength?.message} optional>
          <Input id={`${idPrefix}-strength`} placeholder="e.g. 650 mg" aria-invalid={!!errors.strength} {...register("strength")} />
        </FormField>
        <FormField label="Dosage form" htmlFor={`${idPrefix}-form`} error={errors.dosageForm?.message} optional>
          <>
            <Input id={`${idPrefix}-form`} list={`${idPrefix}-forms`} placeholder="e.g. TABLET" aria-invalid={!!errors.dosageForm} {...register("dosageForm")} />
            <datalist id={`${idPrefix}-forms`}>
              {DOSAGE_FORMS.map((formName) => (
                <option key={formName} value={formName} />
              ))}
            </datalist>
          </>
        </FormField>
        <FormField label="Batch number" htmlFor={`${idPrefix}-batch`} error={errors.batchNumber?.message} optional>
          <Input id={`${idPrefix}-batch`} placeholder="Printed on the pack" aria-invalid={!!errors.batchNumber} {...register("batchNumber")} />
        </FormField>
        <FormField label="Category" htmlFor={`${idPrefix}-category`} error={errors.category?.message}>
          <Select id={`${idPrefix}-category`} aria-invalid={!!errors.category} {...register("category")}>
            {MEDICINE_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="Expiry month"
          htmlFor={`${idPrefix}-expiry`}
          error={errors.expiryMonth?.message}
          hint="Use the month printed on the pack. MedLoop treats the medicine as valid until the end of that month. Leave blank if you cannot find it — we will never guess."
        >
          <Input id={`${idPrefix}-expiry`} type="month" aria-invalid={!!errors.expiryMonth} {...register("expiryMonth")} />
        </FormField>
        <FormField label="Manufacturing month" htmlFor={`${idPrefix}-mfg`} error={errors.manufacturingMonth?.message} optional>
          <Input id={`${idPrefix}-mfg`} type="month" aria-invalid={!!errors.manufacturingMonth} {...register("manufacturingMonth")} />
        </FormField>
        <FormField label="Quantity" htmlFor={`${idPrefix}-quantity`} error={errors.quantity?.message}>
          <Input id={`${idPrefix}-quantity`} type="number" min={1} max={10000} inputMode="numeric" aria-invalid={!!errors.quantity} {...register("quantity")} />
        </FormField>
        <FormField label="Unit" htmlFor={`${idPrefix}-unit`} error={errors.unit?.message}>
          <Select id={`${idPrefix}-unit`} {...register("unit")}>
            {MEDICINE_UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Prescription required?" htmlFor={`${idPrefix}-rx`} error={errors.prescriptionRequired?.message}>
          <Select id={`${idPrefix}-rx`} {...register("prescriptionRequired")}>
            <option value="unknown">Not sure</option>
            <option value="yes">Yes — prescription medicine</option>
            <option value="no">No — over the counter</option>
          </Select>
        </FormField>
        <FormField label="Belongs to" htmlFor={`${idPrefix}-member`} error={errors.assignedMemberId?.message} optional>
          <Select id={`${idPrefix}-member`} {...register("assignedMemberId")}>
            <option value="">Shared / unassigned</option>
            {activeMembers.map((member) => (
              <option key={member.userId ?? member.id} value={member.userId ?? ""}>
                {member.name} {member.role === "VIEWER" ? "(view only)" : ""}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Storage notes" htmlFor={`${idPrefix}-storage`} error={errors.storageNotes?.message} optional hint="Copy the storage instruction from the pack, e.g. “Store below 25°C”.">
          <Input id={`${idPrefix}-storage`} placeholder="e.g. Store in a cool, dry place" aria-invalid={!!errors.storageNotes} {...register("storageNotes")} />
        </FormField>
        <FormField label="Notes" htmlFor={`${idPrefix}-notes`} error={errors.notes?.message} optional>
          <Textarea id={`${idPrefix}-notes`} rows={2} placeholder="Anything else the household should know" aria-invalid={!!errors.notes} {...register("notes")} />
        </FormField>
      </div>
    </div>
  );
}

export function categoryLabel(category: MedicineCategory | string): string {
  return CATEGORY_LABELS[category as MedicineCategory] ?? category;
}
