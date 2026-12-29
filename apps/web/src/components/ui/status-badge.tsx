import { Badge } from "@/components/ui/badge";
import {
  COLLECTION_STATUS_META,
  DELIVERY_STATUS_META,
  EXPIRY_META,
  ORDER_STATUS_META,
  PRESCRIPTION_STATUS_META,
  VERIFICATION_META,
  type Tone,
} from "@/lib/format";

type Kind = "expiry" | "collection" | "order" | "prescription" | "delivery" | "verification";

const MAPS: Record<Kind, Record<string, { label: string; tone: Tone }>> = {
  expiry: EXPIRY_META,
  collection: COLLECTION_STATUS_META,
  order: ORDER_STATUS_META,
  prescription: PRESCRIPTION_STATUS_META,
  delivery: DELIVERY_STATUS_META,
  verification: VERIFICATION_META,
};

export function StatusBadge({ kind, status, className }: { kind: Kind; status: string; className?: string }) {
  const meta = MAPS[kind][status];
  return (
    <Badge tone={meta?.tone ?? "secondary"} className={className}>
      {meta?.label ?? status.replaceAll("_", " ").toLowerCase()}
    </Badge>
  );
}

export function verificationTone(status: string): Tone {
  return VERIFICATION_META[status as keyof typeof VERIFICATION_META]?.tone ?? "secondary";
}
