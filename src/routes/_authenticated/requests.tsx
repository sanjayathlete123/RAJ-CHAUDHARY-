import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useState } from "react";
import { toast } from "sonner";
import { addMonths, formatCurrency, formatDate, todayISO } from "@/lib/gym";
import { Check, X, Inbox } from "lucide-react";

export const Route = createFileRoute("/_authenticated/requests")({
  component: RequestsPage,
});

function RequestsPage() {
  const qc = useQueryClient();
  const [approving, setApproving] = useState<any | null>(null);
  const [customFee, setCustomFee] = useState("");

  const { data: requests, isLoading } = useQuery({
    queryKey: ["requests"],
    queryFn: async () => (await supabase.from("registration_requests").select("*").eq("status", "pending").order("created_at", { ascending: false })).data ?? [],
  });

  async function reject(id: string) {
    if (!confirm("Reject this request?")) return;
    const { error } = await supabase.from("registration_requests").update({ status: "rejected", processed_at: new Date().toISOString() }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Request rejected");
    qc.invalidateQueries({ queryKey: ["requests"] });
    qc.invalidateQueries({ queryKey: ["requests-pending-count"] });
  }

  async function approve(req: any, paymentReceived: boolean) {
    const fee = Number(customFee || req.requested_fee);
    const { data: plan } = await supabase.from("membership_plans").select("duration_months").eq("id", req.plan_id).maybeSingle();
    const months = plan?.duration_months ?? 1;
    const join = todayISO();
    const validTill = addMonths(join, months);

    const { error: insErr } = await supabase.from("members").insert({
      full_name: req.full_name, mobile: req.mobile, gender: req.gender, age: req.age,
      address: req.address, emergency_contact: req.emergency_contact, photo_url: req.photo_url,
      notes: req.notes, plan_id: req.plan_id, plan_name: req.plan_name, fee,
      duration_months: months, join_date: join, valid_till: validTill,
      payment_received: paymentReceived,
    });
    if (insErr) return toast.error(insErr.message);
    if (paymentReceived) {
  const { data: newMember } = await supabase
    .from("members")
    .select("id")
    .eq("mobile", req.mobile)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (newMember) {
    await supabase.from("payments").insert({
      member_id: newMember.id,
      amount: fee,
      months_added: months,
      payment_date: join,
      previous_valid_till: join,
      new_valid_till: validTill,
      note: "Initial membership payment",
    });
  }
}
    await supabase.from("registration_requests").update({ status: "approved", processed_at: new Date().toISOString() }).eq("id", req.id);

    toast.success(`Member added (${paymentReceived ? "Active" : "Pending Payment"})`);
    setApproving(null); setCustomFee("");
    qc.invalidateQueries();
  }

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-4xl tracking-tight">New Requests</h1>
        <p className="text-muted-foreground">Pending member registrations</p>
      </header>

      {isLoading ? <p className="text-muted-foreground">Loading…</p> :
       !requests?.length ? (
        <Card className="p-12 text-center">
          <Inbox className="size-12 mx-auto text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">No pending requests</p>
        </Card>
       ) : (
        <div className="grid gap-4">
          {requests.map(r => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap gap-4 justify-between items-start">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{r.full_name}</h3>
                    <Badge variant="outline">{r.gender}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">📱 {r.mobile} {r.age ? `• Age ${r.age}` : ""}</p>
                  <div className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
                    <div><span className="text-muted-foreground">Plan:</span> <b>{r.plan_name}</b></div>
                    <div><span className="text-muted-foreground">Fee:</span> <b>{formatCurrency(Number(r.requested_fee))}</b></div>
                    {r.address && <div className="sm:col-span-2"><span className="text-muted-foreground">Address:</span> {r.address}</div>}
                    {r.emergency_contact && <div><span className="text-muted-foreground">Emergency:</span> {r.emergency_contact}</div>}
                    {r.notes && <div className="sm:col-span-2"><span className="text-muted-foreground">Notes:</span> {r.notes}</div>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-3">Submitted {formatDate(r.created_at)}</p>
                </div>
                <div className="flex flex-col gap-2 w-full sm:w-auto">
                  <Button onClick={() => { setApproving(r); setCustomFee(String(r.requested_fee)); }}><Check className="size-4 mr-1" />Approve</Button>
                  <Button variant="outline" onClick={() => reject(r.id)}><X className="size-4 mr-1" />Reject</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!approving} onOpenChange={o => { if (!o) { setApproving(null); setCustomFee(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve {approving?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Fee (you can override)</Label>
              <Input type="number" value={customFee} onChange={e => setCustomFee(e.target.value)} />
              <p className="text-xs text-muted-foreground">Plan default: {approving && formatCurrency(Number(approving.requested_fee))}</p>
            </div>
            <div className="rounded-md bg-muted p-4 text-sm">
              <p className="font-medium mb-1">Payment Received?</p>
              <p className="text-muted-foreground">If yes, member becomes Active. If no, member is added as Pending Payment.</p>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => approve(approving, false)}>Payment NOT received</Button>
            <Button onClick={() => approve(approving, true)}>Payment Received → Activate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
