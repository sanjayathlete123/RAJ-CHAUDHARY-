import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useState } from "react";
import { ArrowLeft, Pencil, Trash2, IndianRupee } from "lucide-react";
import { toast } from "sonner";
import { addMonths, computeStatus, formatCurrency, formatDate, todayISO } from "@/lib/gym";
import { StatusBadge } from "./members.index";

export const Route = createFileRoute("/_authenticated/members/$id")({
  component: MemberDetail,
});

function MemberDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [showPay, setShowPay] = useState(false);
  const [showEdit, setShowEdit] = useState(false);

  const { data: member, isLoading } = useQuery({
    queryKey: ["member", id],
    queryFn: async () => (await supabase.from("members").select("*").eq("id", id).maybeSingle()).data,
  });
  const { data: payments } = useQuery({
    queryKey: ["payments", id],
    queryFn: async () => (await supabase.from("payments").select("*").eq("member_id", id).order("payment_date", { ascending: false })).data ?? [],
  });

  async function deleteMember() {
    if (!confirm("Delete this member permanently?")) return;
    const { error } = await supabase.from("members").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Member deleted");
    qc.invalidateQueries();
    navigate({ to: "/members", search: { filter: "all", q: "" } });
  }

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (!member) return <p className="text-muted-foreground">Member not found. <Link to="/members" search={{ filter: "all", q: "" }} className="text-primary underline">Back</Link></p>;

  const status = computeStatus(member.valid_till, member.payment_received);

  return (
    <div>
      <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/members", search: { filter: "all", q: "" } })} className="mb-4">
        <ArrowLeft className="size-4 mr-1" />Back to Members
      </Button>

      <header className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl tracking-tight">{member.full_name}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="text-muted-foreground mt-1 font-mono text-sm">{member.member_id} • 📱 {member.mobile}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button onClick={() => setShowPay(true)}><IndianRupee className="size-4 mr-1" />Record Payment</Button>
          <Button variant="outline" onClick={() => setShowEdit(true)}><Pencil className="size-4 mr-1" />Edit</Button>
          <Button variant="outline" onClick={deleteMember} className="text-destructive hover:text-destructive"><Trash2 className="size-4 mr-1" />Delete</Button>
        </div>
      </header>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <h2 className="font-display text-xl">Membership Details</h2>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <Info label="Plan" value={member.plan_name} />
            <Info label="Fee" value={formatCurrency(Number(member.fee))} />
            <Info label="Join Date" value={formatDate(member.join_date)} />
            <Info label="Valid Till" value={formatDate(member.valid_till)} highlight={status === "expired"} />
            <Info label="Gender" value={member.gender || "—"} />
            <Info label="Age" value={member.age?.toString() || "—"} />
            <Info label="Emergency Contact" value={member.emergency_contact || "—"} />
            <Info label="Address" value={member.address || "—"} />
          </div>
          {member.notes && <div className="text-sm pt-3 border-t"><div className="text-muted-foreground mb-1">Notes</div>{member.notes}</div>}
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-xl mb-3">Payment History</h2>
          {!payments?.length ? <p className="text-sm text-muted-foreground">No payments yet</p> :
            <ul className="space-y-3">
              {payments.map(p => (
                <li key={p.id} className="flex justify-between items-start border-b pb-2 last:border-0">
                  <div>
                    <div className="font-semibold">{formatCurrency(Number(p.amount))}</div>
                    <div className="text-xs text-muted-foreground">{formatDate(p.payment_date)}</div>
                    <div className="text-xs text-muted-foreground">Extended to {formatDate(p.new_valid_till)}</div>
                  </div>
                  <span className="text-xs bg-muted px-2 py-0.5 rounded">+{p.months_added}m</span>
                </li>
              ))}
            </ul>
          }
        </Card>
      </div>

      <RecordPaymentDialog open={showPay} onOpenChange={setShowPay} member={member} />
      <EditMemberDialog open={showEdit} onOpenChange={setShowEdit} member={member} />
    </div>
  );
}

function Info({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return <div><div className="text-muted-foreground text-xs uppercase tracking-wide">{label}</div><div className={`mt-0.5 ${highlight ? "text-destructive font-semibold" : ""}`}>{value}</div></div>;
}

function RecordPaymentDialog({ open, onOpenChange, member }: { open: boolean; onOpenChange: (o: boolean) => void; member: any }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState(String(member.fee));
  const [months, setMonths] = useState(String(member.duration_months || 1));
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const m = Number(months);
    const amt = Number(amount);
    if (!amt || !m) return toast.error("Enter valid amount and months");
    setBusy(true);
    const baseDate = computeStatus(member.valid_till, member.payment_received) === "expired" ? date : member.valid_till;
    const newValidTill = addMonths(baseDate, m);
    const { error: pe } = await supabase.from("payments").insert({
      member_id: member.id, amount: amt, months_added: m, payment_date: date,
      previous_valid_till: member.valid_till, new_valid_till: newValidTill, note: note || null,
    });
    if (pe) { setBusy(false); return toast.error(pe.message); }
    const { error: ue } = await supabase.from("members").update({ valid_till: newValidTill, payment_received: true }).eq("id", member.id);
    setBusy(false);
    if (ue) return toast.error(ue.message);
    toast.success(`Payment recorded. Valid till ${formatDate(newValidTill)}`);
    onOpenChange(false);
    qc.invalidateQueries();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Record Payment — {member.full_name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="rounded-md bg-muted p-3 text-sm">
            Current Valid Till: <b>{formatDate(member.valid_till)}</b>
          </div>
          <div><Label>Amount</Label><Input type="number" value={amount} onChange={e => setAmount(e.target.value)} /></div>
          <div><Label>Months to Extend</Label><Input type="number" min="1" value={months} onChange={e => setMonths(e.target.value)} /></div>
          <div><Label>Payment Date</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div><Label>Note</Label><Textarea value={note} onChange={e => setNote(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Saving…" : "Record Payment"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditMemberDialog({ open, onOpenChange, member }: { open: boolean; onOpenChange: (o: boolean) => void; member: any }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    full_name: member.full_name, mobile: member.mobile, gender: member.gender || "Male",
    age: member.age?.toString() || "", address: member.address || "", emergency_contact: member.emergency_contact || "",
    notes: member.notes || "", plan_id: member.plan_id, fee: String(member.fee), valid_till: member.valid_till,
  });
  const [busy, setBusy] = useState(false);

  const { data: plans } = useQuery({
    queryKey: ["plans-all"],
    queryFn: async () => (await supabase.from("membership_plans").select("*").order("sort_order")).data ?? [],
    enabled: open,
  });

  async function save() {
    setBusy(true);
    const plan = plans?.find(p => p.id === form.plan_id);
    const { error } = await supabase.from("members").update({
      full_name: form.full_name, mobile: form.mobile, gender: form.gender,
      age: form.age ? Number(form.age) : null, address: form.address || null,
      emergency_contact: form.emergency_contact || null, notes: form.notes || null,
      plan_id: form.plan_id, plan_name: plan?.name ?? member.plan_name,
      duration_months: plan?.duration_months ?? member.duration_months,
      fee: Number(form.fee), valid_till: form.valid_till,
    }).eq("id", member.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Member updated");
    onOpenChange(false);
    qc.invalidateQueries();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Edit Member</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Name</Label><Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></div>
            <div><Label>Mobile</Label><Input value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} /></div>
            <div><Label>Gender</Label>
              <Select value={form.gender} onValueChange={v => setForm({ ...form, gender: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["Male","Female","Other"].map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Age</Label><Input type="number" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} /></div>
            <div><Label>Plan</Label>
              <Select value={form.plan_id} onValueChange={v => {
                const p = plans?.find(x => x.id === v);
                setForm({ ...form, plan_id: v, fee: p ? String(p.price) : form.fee });
              }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{plans?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Fee</Label><Input type="number" value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })} /></div>
            <div><Label>Valid Till</Label><Input type="date" value={form.valid_till} onChange={e => setForm({ ...form, valid_till: e.target.value })} /></div>
            <div><Label>Emergency Contact</Label><Input value={form.emergency_contact} onChange={e => setForm({ ...form, emergency_contact: e.target.value })} /></div>
          </div>
          <div><Label>Address</Label><Textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
          <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save Changes"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
