import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Users, UserCheck, Clock, AlertTriangle, UserPlus, IndianRupee } from "lucide-react";
import { computeStatus, formatCurrency } from "@/lib/gym";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { data: members } = useQuery({
    queryKey: ["members-all"],
    queryFn: async () => (await supabase.from("members").select("*")).data ?? [],
  });
  const { data: requests } = useQuery({
    queryKey: ["requests-pending-count"],
    queryFn: async () => (await supabase.from("registration_requests").select("id").eq("status", "pending")).data ?? [],
  });
  const { data: payments } = useQuery({
    queryKey: ["payments-month"],
    queryFn: async () => {
      const first = new Date(); first.setDate(1); first.setHours(0,0,0,0);
      const { data } = await supabase.from("payments").select("amount,payment_date").gte("payment_date", first.toISOString().slice(0,10));
      return data ?? [];
    },
  });

  const stats = {
    total: members?.length ?? 0,
    active: members?.filter(m => computeStatus(m.valid_till, m.payment_received) === "active").length ?? 0,
    pending: members?.filter(m => computeStatus(m.valid_till, m.payment_received) === "pending_payment").length ?? 0,
    expired: members?.filter(m => computeStatus(m.valid_till, m.payment_received) === "expired").length ?? 0,
    requests: requests?.length ?? 0,
    collection: payments?.reduce((s, p) => s + Number(p.amount), 0) ?? 0,
  };

  const cards = [
    { label: "Total Members", value: stats.total, icon: Users, color: "bg-secondary text-secondary-foreground", to: "/members", search: { filter: "all" as const } },
    { label: "Active", value: stats.active, icon: UserCheck, color: "bg-success text-success-foreground", to: "/members", search: { filter: "active" as const } },
    { label: "Pending Payment", value: stats.pending, icon: Clock, color: "bg-warning text-warning-foreground", to: "/members", search: { filter: "pending_payment" as const } },
    { label: "Expired", value: stats.expired, icon: AlertTriangle, color: "bg-primary text-primary-foreground", to: "/members", search: { filter: "expired" as const } },
    {
  label: "New Requests",
  value: stats.requests,
  icon: UserPlus,
  color: stats.requests > 0
    ? "bg-destructive text-destructive-foreground"
    : "bg-secondary text-secondary-foreground",
  to: "/requests",
  search: undefined,
  alert: stats.requests > 0,
},
    { label: "This Month Collection", value: formatCurrency(stats.collection), icon: IndianRupee, color: "bg-success text-success-foreground", to: "/payments", search: undefined },
  ];

  return (
    <div>
      <div className="mb-8 rounded-3xl overflow-hidden bg-gradient-to-r from-red-950 via-black to-red-900 text-white p-8 shadow-2xl">
  <div className="max-w-3xl">
    <p className="uppercase tracking-[0.3em] text-red-300 text-xs mb-2">
      The Fitness Connection
    </p>

    <h1 className="text-5xl font-bold mb-3">
      Owner Dashboard
    </h1>

    
    <p className="text-zinc-300 text-lg">
      Managed By Raj Chaudhary 
    </p>
  
  </div>
</div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(c => (
          <Link key={c.label} to={c.to} search={c.search as any}>
            <Card
  className={`group p-5 rounded-2xl border-0 bg-white shadow-md hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 ${
    (c as any).alert
      ? "border-2 border-red-500 animate-pulse"
      : ""
  }`}
>
              <div className="flex items-start justify-between">
                <div className={`size-11 rounded-md grid place-items-center ${c.color}`}><c.icon className="size-5" /></div>
              </div>
              <div className="mt-4 font-display text-3xl tracking-tight">{c.value}</div>
              <div className="text-sm text-muted-foreground mt-1">{c.label}</div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
