import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dumbbell, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/gym";

export const Route = createFileRoute("/register")({
  ssr: false,
  component: RegisterPage,
});

function RegisterPage() {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    full_name: "", mobile: "", gender: "Male", age: "", address: "",
    emergency_contact: "", notes: "", plan_id: "",
  });

  const { data: plans } = useQuery({
    queryKey: ["plans-active"],
    queryFn: async () => {
      const { data } = await supabase.from("membership_plans").select("*").eq("is_active", true).order("sort_order");
      return data ?? [];
    },
  });

  const { data: settings } = useQuery({
    queryKey: ["gym_settings"],
    queryFn: async () => (await supabase.from("gym_settings").select("*").eq("id", 1).maybeSingle()).data,
  });

  const selectedPlan = plans?.find(p => p.id === form.plan_id);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.full_name.trim() || !form.mobile.trim() || !form.gender || !selectedPlan) {
      toast.error("Please fill all required fields");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("registration_requests").insert({
      full_name: form.full_name.trim(),
      mobile: form.mobile.trim(),
      gender: form.gender,
      age: form.age ? Number(form.age) : null,
      address: form.address || null,
      emergency_contact: form.emergency_contact || null,
      notes: form.notes || null,
      plan_id: selectedPlan.id,
      plan_name: selectedPlan.name,
      requested_fee: selectedPlan.price,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setDone(true);
  }

  if (done) {
    return (
      <div className="min-h-screen grid place-items-center bg-secondary text-secondary-foreground p-6">
        <Card className="max-w-md w-full p-8 text-center">
          <CheckCircle2 className="size-16 text-success mx-auto" />
          <h1 className="font-display text-3xl mt-4">Registration Submitted</h1>
          <p className="text-muted-foreground mt-2">Your request has been sent to the gym owner. You will be notified once approved.</p>
          <Button className="mt-6 w-full" onClick={() => { setDone(false); setForm({ full_name: "", mobile: "", gender: "Male", age: "", address: "", emergency_contact: "", notes: "", plan_id: "" }); }}>Register another</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/40 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-3 bg-secondary text-secondary-foreground px-5 py-3 rounded-md">
            <div className="size-9 rounded bg-primary grid place-items-center"><Dumbbell className="size-5" /></div>
            <span className="font-display tracking-widest">{settings?.gym_name || "THE FITNESS CONNECTION"}</span>
          </div>
          <h1 className="font-display text-4xl mt-6 tracking-tight">Member Registration</h1>
          <p className="text-muted-foreground mt-2">Fill the form below to request your membership.</p>
        </div>
        <Card className="p-6 sm:p-8">
          <form onSubmit={onSubmit} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Full Name *"><Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required /></Field>
              <Field label="Mobile Number *"><Input value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} required inputMode="numeric" /></Field>
              <Field label="Gender *">
                <Select value={form.gender} onValueChange={v => setForm({ ...form, gender: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Age"><Input type="number" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} /></Field>
            </div>
            <Field label="Membership Plan *">
              <Select value={form.plan_id} onValueChange={v => setForm({ ...form, plan_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select a plan" /></SelectTrigger>
                <SelectContent>
                  {plans?.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name} — {formatCurrency(Number(p.price))}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Address"><Textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label="Emergency Contact"><Input value={form.emergency_contact} onChange={e => setForm({ ...form, emergency_contact: e.target.value })} /></Field>
            <Field label="Notes"><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></Field>
            <Button type="submit" size="lg" disabled={busy} className="w-full">{busy ? "Submitting…" : "Submit Registration"}</Button>
          </form>
        </Card>
        <div className="text-center mt-6 text-sm text-muted-foreground">
          Gym Owner? <Link to="/auth" className="text-primary hover:underline">Sign in</Link>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label>{label}</Label>{children}</div>;
}
