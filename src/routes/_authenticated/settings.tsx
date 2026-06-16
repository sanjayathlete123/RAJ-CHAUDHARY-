import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, QrCode } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/gym";
import { QRCodeSVG } from "qrcode.react";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const qc = useQueryClient();
  const [gymName, setGymName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [showQR, setShowQR] = useState(false);
  const [planDialog, setPlanDialog] = useState<{ open: boolean; plan: any | null }>({ open: false, plan: null });

  const { data: settings } = useQuery({
    queryKey: ["gym_settings"],
    queryFn: async () => (await supabase.from("gym_settings").select("*").eq("id", 1).maybeSingle()).data,
  });
  const { data: plans } = useQuery({
    queryKey: ["plans-all"],
    queryFn: async () => (await supabase.from("membership_plans").select("*").order("sort_order")).data ?? [],
  });

  useEffect(() => {
    if (settings) { setGymName(settings.gym_name); setLogoUrl(settings.logo_url || ""); }
  }, [settings]);

  const registerUrl = useMemo(() => (typeof window !== "undefined" ? `${window.location.origin}/register` : ""), []);

  async function saveGym() {
    const { error } = await supabase.from("gym_settings").update({ gym_name: gymName, logo_url: logoUrl || null }).eq("id", 1);
    if (error) return toast.error(error.message);
    toast.success("Gym settings saved");
    qc.invalidateQueries({ queryKey: ["gym_settings"] });
  }

  async function deletePlan(id: string) {
    if (!confirm("Delete this plan?")) return;
    const { error } = await supabase.from("membership_plans").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Plan deleted");
    qc.invalidateQueries({ queryKey: ["plans-all"] });
  }

  async function togglePlan(plan: any) {
    const { error } = await supabase.from("membership_plans").update({ is_active: !plan.is_active }).eq("id", plan.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["plans-all"] });
  }

  return (
    <div>
      <header className="mb-6 flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Manage your gym and membership plans</p>
        </div>
        <Button variant="outline" onClick={() => setShowQR(true)}><QrCode className="size-4 mr-2" />Registration QR</Button>
      </header>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="font-display text-xl mb-4">Gym Information</h2>
          <div className="space-y-3">
            <div><Label>Gym Name</Label><Input value={gymName} onChange={e => setGymName(e.target.value)} /></div>
            <div><Label>Logo URL (optional)</Label><Input value={logoUrl} onChange={e => setLogoUrl(e.target.value)} placeholder="https://…" /></div>
            <Button onClick={saveGym}>Save</Button>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-display text-xl">Membership Plans</h2>
            <Button size="sm" onClick={() => setPlanDialog({ open: true, plan: null })}><Plus className="size-4 mr-1" />Add Plan</Button>
          </div>
          <div className="divide-y">
            {plans?.map(p => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">{p.name}</div>
                  <div className="text-sm text-muted-foreground">{formatCurrency(Number(p.price))} • {p.duration_months}m{p.is_couple ? " • Couples" : ""}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={p.is_active} onCheckedChange={() => togglePlan(p)} />
                  <Button size="icon" variant="ghost" onClick={() => setPlanDialog({ open: true, plan: p })}><Pencil className="size-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => deletePlan(p.id)} className="text-destructive"><Trash2 className="size-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <PlanDialog state={planDialog} onClose={() => setPlanDialog({ open: false, plan: null })} />

      <Dialog open={showQR} onOpenChange={setShowQR}>
        <DialogContent>
          <DialogHeader><DialogTitle>Public Registration QR</DialogTitle></DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="p-4 bg-white rounded-md border">
              {registerUrl && <QRCodeSVG value={registerUrl} size={220} />}
            </div>
            <div className="text-sm text-center break-all text-muted-foreground">{registerUrl}</div>
            <Button onClick={() => { navigator.clipboard.writeText(registerUrl); toast.success("Link copied"); }}>Copy link</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PlanDialog({ state, onClose }: { state: { open: boolean; plan: any | null }; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", price: "", duration_months: "1", is_couple: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.plan) setForm({ name: state.plan.name, price: String(state.plan.price), duration_months: String(state.plan.duration_months), is_couple: state.plan.is_couple });
    else setForm({ name: "", price: "", duration_months: "1", is_couple: false });
  }, [state.plan, state.open]);

  async function save() {
    if (!form.name.trim() || !form.price) return toast.error("Fill name and price");
    setBusy(true);
    const payload = { name: form.name.trim(), price: Number(form.price), duration_months: Number(form.duration_months), is_couple: form.is_couple };
    const { error } = state.plan
      ? await supabase.from("membership_plans").update(payload).eq("id", state.plan.id)
      : await supabase.from("membership_plans").insert({ ...payload, sort_order: 99 });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Plan saved");
    qc.invalidateQueries({ queryKey: ["plans-all"] });
    qc.invalidateQueries({ queryKey: ["plans-active"] });
    onClose();
  }

  return (
    <Dialog open={state.open} onOpenChange={o => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{state.plan ? "Edit Plan" : "Add Plan"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Plan Name</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Price (₹)</Label><Input type="number" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></div>
            <div><Label>Duration (months)</Label><Input type="number" min="1" value={form.duration_months} onChange={e => setForm({ ...form, duration_months: e.target.value })} /></div>
          </div>
          <div className="flex items-center gap-3"><Switch checked={form.is_couple} onCheckedChange={v => setForm({ ...form, is_couple: v })} /><Label>Couples plan</Label></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
