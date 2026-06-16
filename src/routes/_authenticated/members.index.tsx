import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMemo, useState } from "react";
import { Search, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { addMonths, computeStatus, formatCurrency, formatDate, todayISO, type MemberStatus } from "@/lib/gym";
import { z } from "zod";

type Filter = "all" | "active" | "pending_payment" | "expired";

export const Route = createFileRoute("/_authenticated/members/")({
  validateSearch: (s: Record<string, unknown>) => ({
    filter: (s.filter as Filter) || "all",
    q: (s.q as string) || "",
  }),
  component: MembersPage,
});

function MembersPage() {
  const { filter, q } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [showExisting, setShowExisting] = useState(false);

  const { data: members, isLoading } = useQuery({
    queryKey: ["members"],
    queryFn: async () => (await supabase.from("members").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  const filtered = useMemo(() => {
    if (!members) return [];
    const ql = q.toLowerCase();
    return members.filter(m => {
      const s = computeStatus(m.valid_till, m.payment_received);
      if (filter !== "all" && s !== filter) return false;
      if (ql && !`${m.full_name} ${m.mobile} ${m.member_id}`.toLowerCase().includes(ql)) return false;
      return true;
    });
  }, [members, filter, q]);

  function setFilter(f: Filter) { navigate({ to: "/members", search: { filter: f, q } }); }
  function setQ(v: string) { navigate({ to: "/members", search: { filter, q: v } }); }

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-tight">Members</h1>
          <p className="text-muted-foreground">{filtered.length} of {members?.length ?? 0}</p>
        </div>
        <div className="flex gap-2">
  <Button
    onClick={() => navigate({ to: "/register" })}
  >
    <Plus className="size-4 mr-2" />
    Add Member
  </Button>

<Button
onClick={() => setShowExisting(true)}
variant="outline"

>

<UserPlus className="size-4 mr-2" />
Add Existing Member

  </Button>
</div>

      </header>

      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, mobile, or member ID…" className="pl-9" />
        </div>
        <Tabs value={filter} onValueChange={v => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="pending_payment">Pending</TabsTrigger>
            <TabsTrigger value="expired">Expired</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Member ID</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Mobile</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Fee</th>
                <th className="px-4 py-3 font-medium">Valid Till</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">Loading…</td></tr> :
              !filtered.length ? <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No members</td></tr> :
              filtered.map(m => {
                const status = computeStatus(m.valid_till, m.payment_received);
                return (
                  <tr key={m.id}
                      onClick={() => navigate({ to: "/members/$id", params: { id: m.id } })}
                      className={`border-t cursor-pointer hover:bg-muted/40 ${status === "expired" ? "bg-destructive/5" : ""}`}>
                    <td className="px-4 py-3 font-mono text-xs">{m.member_id}</td>
                    <td className="px-4 py-3 font-medium">{m.full_name}</td>
                    <td className="px-4 py-3">{m.mobile}</td>
                    <td className="px-4 py-3">{m.plan_name}</td>
                    <td className="px-4 py-3">{formatCurrency(Number(m.fee))}</td>
                    <td className={`px-4 py-3 ${status === "expired" ? "text-destructive font-semibold" : ""}`}>{formatDate(m.valid_till)}</td>
                    <td className="px-4 py-3"><StatusBadge status={status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <ExistingMemberDialog open={showExisting} onOpenChange={setShowExisting} onCreated={() => qc.invalidateQueries({ queryKey: ["members"] })} />
    </div>
  );
}

export function StatusBadge({ status }: { status: MemberStatus }) {
  const cfg = {
    active: { label: "Active", cls: "bg-success text-success-foreground" },
    pending_payment: { label: "Pending Payment", cls: "bg-warning text-warning-foreground" },
    expired: { label: "Expired", cls: "bg-destructive text-destructive-foreground" },
  }[status];
  return <Badge className={cfg.cls}>{cfg.label}</Badge>;
}

function ExistingMemberDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", mobile: "", plan_id: "", fee: "", valid_till: "", notes: "" });
  const [busy, setBusy] = useState(false);

  const { data: plans } = useQuery({
    queryKey: ["plans-active"],
    queryFn: async () => (await supabase.from("membership_plans").select("*").eq("is_active", true).order("sort_order")).data ?? [],
    enabled: open,
  });

  async function submit() {
  const plan = plans?.find(p => p.id === form.plan_id);

  if (
    !form.name.trim() ||
    !form.mobile.trim() ||
    !plan ||
    !form.fee ||
    !form.valid_till
  ) {
    toast.error("Fill all required fields");
    return;
  }

  setBusy(true);

  const { data: member, error } = await supabase
    .from("members")
    .insert({
      full_name: form.name.trim(),
      mobile: form.mobile.trim(),
      plan_id: plan.id,
      plan_name: plan.name,
      fee: Number(form.fee),
      duration_months: plan.duration_months,
      join_date: todayISO(),
      valid_till: form.valid_till,
      payment_received: true,
      is_existing: true,
      notes: form.notes || null,
    })
    .select("id")
    .single();

  if (error) {
    setBusy(false);
    return toast.error(error.message);
  }

  await supabase.from("payments").insert({
    member_id: member.id,
    amount: Number(form.fee),
    months_added: plan.duration_months,
    payment_date: todayISO(),
    previous_valid_till: todayISO(),
    new_valid_till: form.valid_till,
    note: "Existing member imported",
  });

  setBusy(false);

  toast.success("Existing member added");

  setForm({
    name: "",
    mobile: "",
    plan_id: "",
    fee: "",
    valid_till: "",
    notes: "",
  });

  onOpenChange(false);
  onCreated();
}
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Existing Member</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Mobile *</Label><Input value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} /></div>
          <div><Label>Plan *</Label>
            <Select value={form.plan_id} onValueChange={v => {
              const p = plans?.find(x => x.id === v);
              setForm({ ...form, plan_id: v, fee: p ? String(p.price) : form.fee });
            }}>
              <SelectTrigger><SelectValue placeholder="Select plan" /></SelectTrigger>
              <SelectContent>{plans?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Fee *</Label><Input type="number" value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })} /></div>
          <div><Label>Membership Valid Till *</Label><Input type="date" value={form.valid_till} onChange={e => setForm({ ...form, valid_till: e.target.value })} /></div>
          <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Saving…" : "Add Member"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
