import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/gym";
import { Download, IndianRupee } from "lucide-react";

export const Route = createFileRoute("/_authenticated/payments")({
  component: PaymentsPage,
});

function PaymentsPage() {
  const navigate = useNavigate();
  const { data: payments } = useQuery({
    queryKey: ["all-payments"],
    queryFn: async () => (await supabase.from("payments").select("*, members(full_name, member_id)").order("payment_date", { ascending: false }).limit(200)).data ?? [],
  });

  const first = new Date(); first.setDate(1); first.setHours(0,0,0,0);
  const monthTotal = payments?.filter(p => new Date(p.payment_date) >= first).reduce((s, p) => s + Number(p.amount), 0) ?? 0;

  function exportCSV() {
    if (!payments?.length) return;
    const rows = [["Date", "Member ID", "Member Name", "Amount", "Months Added", "New Valid Till"]];
    payments.forEach((p: any) => rows.push([p.payment_date, p.members?.member_id || "", p.members?.full_name || "", String(p.amount), String(p.months_added), p.new_valid_till]));
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `payments-${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  async function exportMembers() {
    const { data } = await supabase.from("members").select("*").order("member_id");
    if (!data?.length) return;
    const rows = [["Member ID", "Name", "Mobile", "Plan", "Fee", "Join Date", "Valid Till", "Payment Received"]];
    data.forEach(m => rows.push([m.member_id, m.full_name, m.mobile, m.plan_name, String(m.fee), m.join_date, m.valid_till, m.payment_received ? "Yes" : "No"]));
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `members-${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-tight">Payments</h1>
          <p className="text-muted-foreground">Recent payments and exports</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportMembers}><Download className="size-4 mr-2" />Members CSV</Button>
          <Button variant="outline" onClick={exportCSV}><Download className="size-4 mr-2" />Payments CSV</Button>
        </div>
      </header>

      <Card className="p-6 mb-4 bg-secondary text-secondary-foreground">
        <div className="flex items-center gap-4">
          <div className="size-12 rounded-md bg-primary grid place-items-center"><IndianRupee className="size-6" /></div>
          <div>
            <div className="text-sm text-secondary-foreground/70">This Month Collection</div>
            <div className="font-display text-4xl tracking-tight">{formatCurrency(monthTotal)}</div>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 py-3 border-b font-medium">Recent Payments</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Member Name</th>
                <th className="px-4 py-3 font-medium">Member ID</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Extended To</th>
              </tr>
            </thead>
            <tbody>
              {!payments?.length ? <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No payments yet</td></tr> :
                payments.map((p: any) => (
                  <tr key={p.id} className="border-t hover:bg-muted/40 cursor-pointer"
                      onClick={() => p.member_id && navigate({ to: "/members/$id", params: { id: p.member_id } })}>
                    <td className="px-4 py-3">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-3 font-medium">{p.members?.full_name || "—"}</td>
                    <td className="px-4 py-3 font-mono text-xs">{p.members?.member_id || "—"}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(Number(p.amount))}</td>
                    <td className="px-4 py-3">{formatDate(p.new_valid_till)}</td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
