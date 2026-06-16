import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, UserPlus, Users, IndianRupee, Settings as SettingsIcon, LogOut, Menu, Dumbbell } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/requests", label: "New Requests", icon: UserPlus },
  { to: "/members", label: "Members", icon: Users },
  { to: "/payments", label: "Payments", icon: IndianRupee },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export function AppLayout() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: s => s.location.pathname });

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  useEffect(() => { setOpen(false); }, [pathname]);

  const { data: settings } = useQuery({
    queryKey: ["gym_settings"],
    queryFn: async () => {
      const { data } = await supabase.from("gym_settings").select("*").eq("id", 1).maybeSingle();
      return data;
    },
  });

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (loading) return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;
  if (!user) return null;

  const Sidebar = () => (
    <aside className="bg-sidebar text-sidebar-foreground h-full flex flex-col w-64">
      <div className="px-5 py-6 border-b border-sidebar-border flex items-center gap-3">
        <div className="size-10 rounded-md bg-primary grid place-items-center text-primary-foreground">
          <Dumbbell className="size-5" />
        </div>
        <div className="leading-tight">
          <div className="font-display text-lg tracking-wide">{settings?.gym_name || "THE FITNESS CONNECTION"}</div>
          <div className="text-[10px] uppercase tracking-widest text-sidebar-foreground/60">Owner Portal</div>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {nav.map(item => {
          const active = pathname.startsWith(item.to);
          return (
            <Link key={item.to} to={item.to}
              className={cn("flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors",
                active ? "bg-primary text-primary-foreground font-medium" : "hover:bg-sidebar-accent text-sidebar-foreground/80")}>
              <item.icon className="size-4" />{item.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-3 border-t border-sidebar-border">
        <Button variant="ghost" onClick={signOut} className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground">
          <LogOut className="size-4 mr-2" />Sign out
        </Button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen flex bg-muted/30">
      <div className="hidden md:block fixed inset-y-0 left-0"><Sidebar /></div>
      {open && (
        <div className="md:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0"><Sidebar /></div>
        </div>
      )}
      <div className="flex-1 md:ml-64 flex flex-col min-w-0">
        <header className="md:hidden bg-sidebar text-sidebar-foreground px-4 py-3 flex items-center justify-between">
          <button onClick={() => setOpen(true)}><Menu className="size-5" /></button>
          <div className="font-display tracking-wide">{settings?.gym_name || "TFC"}</div>
          <div className="size-5" />
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto"><Outlet /></main>
      </div>
    </div>
  );
}
