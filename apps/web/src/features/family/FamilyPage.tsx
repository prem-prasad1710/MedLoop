import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Home, Mail, Plus, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/label";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/date";
import { useAuth } from "@/lib/auth";
import { useHouseholds } from "@/lib/hooks";
import { initials } from "@/lib/utils";
import type { ConsentRecord, Household, HouseholdMember, HouseholdRole } from "@/types/api";

const CONSENT_SCOPE = "family-care-sharing";

const HOUSEHOLD_ROLE_LABELS: Record<string, string> = { ADMIN: "Admin", MEMBER: "Member", VIEWER: "View only" };

export function FamilyPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const households = useHouseholds();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [removing, setRemoving] = useState<HouseholdMember | null>(null);

  const [memberEmail, setMemberEmail] = useState("");
  const [memberName, setMemberName] = useState("");
  const [memberRole, setMemberRole] = useState<HouseholdRole>("MEMBER");
  const [newHouseholdName, setNewHouseholdName] = useState("");

  useEffect(() => {
    if (!selectedId && households.data && households.data.length > 0) {
      setSelectedId((households.data.find((h) => h.myRole === "ADMIN") ?? households.data[0]).id);
    }
  }, [households.data, selectedId]);

  const household: Household | undefined = households.data?.find((h) => h.id === selectedId) ?? households.data?.[0];
  const isAdmin = household?.myRole === "ADMIN";

  const consents = useQuery({
    queryKey: ["household-consent", household?.id],
    queryFn: () => api.get<ConsentRecord[]>(`/households/${household!.id}/consent`),
    enabled: !!household?.id,
  });
  const consentGranted = !!consents.data?.find((c) => c.scope === CONSENT_SCOPE)?.granted;

  function refreshHouseholds() {
    queryClient.invalidateQueries({ queryKey: ["households"] });
    queryClient.invalidateQueries({ queryKey: ["household-consent"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  }

  const addMember = useMutation({
    mutationFn: () =>
      api.post<Household>(`/households/${household!.id}/members`, {
        email: memberEmail.trim(),
        name: memberName.trim() || undefined,
        role: memberRole,
      }),
    onSuccess: () => {
      toast.success("Family member added");
      setAddOpen(false);
      setMemberEmail("");
      setMemberName("");
      setMemberRole("MEMBER");
      refreshHouseholds();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const createHousehold = useMutation({
    mutationFn: () => api.post<Household>("/households", { name: newHouseholdName.trim() }),
    onSuccess: (created) => {
      toast.success("Household created");
      setCreateOpen(false);
      setNewHouseholdName("");
      setSelectedId(created.id);
      refreshHouseholds();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const removeMember = useMutation({
    mutationFn: (member: HouseholdMember) => api.delete(`/households/${household!.id}/members/${member.id}`),
    onSuccess: () => {
      toast.success("Member removed from the household");
      setRemoving(null);
      refreshHouseholds();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const setConsent = useMutation({
    mutationFn: (granted: boolean) => api.post<ConsentRecord>(`/households/${household!.id}/consent`, { scope: CONSENT_SCOPE, granted }),
    onSuccess: (_, granted) => {
      toast.success(granted ? "Consent recorded for family sharing" : "Consent withdrawn");
      queryClient.invalidateQueries({ queryKey: ["household-consent", household?.id] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (households.isLoading) return <LoadingList rows={4} />;
  if (households.isError) return <ErrorState error={households.error} onRetry={() => households.refetch()} />;
  if (!household) return <ErrorState error={new Error("No household found")} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Family"
        description="Share your household medicine cabinet with the people you live with, with clear permissions and consent."
        actions={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(true)}>
              <Home /> New household
            </Button>
            {isAdmin && (
              <Button onClick={() => setAddOpen(true)}>
                <UserPlus /> Invite member
              </Button>
            )}
          </>
        }
      />

      {(households.data?.length ?? 0) > 1 && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground">Household</span>
          <Select value={household.id} onChange={(event) => setSelectedId(event.target.value)} className="w-full sm:w-72" aria-label="Select household">
            {households.data?.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({HOUSEHOLD_ROLE_LABELS[h.myRole]})
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          {/* Household card */}
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
              <div className="space-y-1.5">
                <CardTitle className="flex items-center gap-2">
                  {household.name} {household.demo && <DemoBadge />}
                </CardTitle>
                <CardDescription>
                  Created {formatDate(household.createdAt)} · Your role: {HOUSEHOLD_ROLE_LABELS[household.myRole]}
                </CardDescription>
              </div>
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Users className="size-5" />
              </span>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {household.members.map((member) => {
                  const isOwner = member.userId === household.ownerId;
                  return (
                    <li key={member.id} className="flex items-center gap-3 rounded-xl border border-border bg-background/50 p-3.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                        {initials(member.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          {member.name} {member.userId === user?.id && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
                          {isOwner && <Badge tone="secondary">Owner</Badge>}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {member.status === "INVITED" && <Badge tone="warning">Invitation pending</Badge>}
                        <Badge tone={member.role === "ADMIN" ? "accent" : member.role === "MEMBER" ? "secondary" : "muted"}>
                          {HOUSEHOLD_ROLE_LABELS[member.role]}
                        </Badge>
                        {isAdmin && !isOwner && (
                          <Button variant="ghost" size="icon-sm" onClick={() => setRemoving(member)} aria-label={`Remove ${member.name}`} className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive">
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 grid gap-3 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground sm:grid-cols-3">
                <p><span className="font-semibold text-foreground">Admin</span> manages the household, members and all medicines.</p>
                <p><span className="font-semibold text-foreground">Member</span> adds and edits medicines and requests collection.</p>
                <p><span className="font-semibold text-foreground">View only</span> sees the shared cabinet but cannot change records.</p>
              </div>
            </CardContent>
          </Card>

          {/* Consent */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" /> Family sharing consent
              </CardTitle>
              <CardDescription>Sharing is permission-based. Record your consent to participate in the shared household cabinet.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/50 p-4">
                <div>
                  <p className="text-sm font-medium">I consent to sharing my household medicine records</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Members of {household.name} with access can see medicines recorded in the shared cabinet. You can withdraw this consent at any time — your individual privacy is protected through household permissions and explicit consent.
                  </p>
                </div>
                <Switch checked={consentGranted} onCheckedChange={(checked) => setConsent.mutate(checked)} disabled={setConsent.isPending} aria-label="Family sharing consent" />
              </div>
              {consents.data && consents.data.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Last recorded: {consentGranted ? "Consent granted" : "Consent not granted"} on {formatDate(consents.data.find((c) => c.scope === CONSENT_SCOPE)?.createdAt)}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Household insights</CardTitle>
              <CardDescription>See how your household is doing on medicine safety and waste.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full">
                <Link to="/app/insights">
                  Open household audit & insights <ArrowRight />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Callout tone="info" title="Invited members">
            If you invite someone who does not have a MedLoop account yet, the invitation stays pending until they register with that email address — they are then added to the household automatically.
          </Callout>

          <Callout tone="warning" title="No medicine sharing outside the household">
            Family Care Mode is for a shared household cabinet only. MedLoop never allows medicines to be sold, donated, exchanged or transferred to other users.
          </Callout>
        </div>
      </div>

      {/* Add member dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite a family member</DialogTitle>
            <DialogDescription>Add someone to {household.name}. Choose what they can do.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Email address" htmlFor="member-email">
              <Input id="member-email" type="email" placeholder="member@example.com" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} />
            </FormField>
            <FormField label="Name" htmlFor="member-name" optional hint="Used until they join with their own account.">
              <Input id="member-name" placeholder="e.g. Priya Sharma" value={memberName} onChange={(event) => setMemberName(event.target.value)} />
            </FormField>
            <FormField label="Role" htmlFor="member-role">
              <Select id="member-role" value={memberRole} onChange={(event) => setMemberRole(event.target.value as HouseholdRole)}>
                <option value="MEMBER">Member — add/edit medicines, request collection</option>
                <option value="ADMIN">Admin — also manage members</option>
                <option value="VIEWER">View only — read-only access</option>
              </Select>
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!/^\S+@\S+\.\S+$/.test(memberEmail.trim())) {
                  toast.error("Enter a valid email address");
                  return;
                }
                addMember.mutate();
              }}
              disabled={addMember.isPending}
            >
              <Mail /> {addMember.isPending ? "Adding…" : "Add member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create household dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new household</DialogTitle>
            <DialogDescription>Useful for a second home or extended family. You will be its admin.</DialogDescription>
          </DialogHeader>
          <FormField label="Household name" htmlFor="new-household-name">
            <Input id="new-household-name" placeholder="e.g. Grandma's Home" value={newHouseholdName} onChange={(event) => setNewHouseholdName(event.target.value)} />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (newHouseholdName.trim().length < 2) {
                  toast.error("Enter a household name");
                  return;
                }
                createHousehold.mutate();
              }}
              disabled={createHousehold.isPending}
            >
              <Plus /> {createHousehold.isPending ? "Creating…" : "Create household"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove this member from the household?"
        description={
          <>
            <span className="font-medium text-foreground">{removing?.name}</span> will lose access to {household.name}'s shared medicine cabinet.
          </>
        }
        confirmLabel="Remove member"
        destructive
        loading={removeMember.isPending}
        onConfirm={() => removing && removeMember.mutate(removing)}
      />
    </div>
  );
}
