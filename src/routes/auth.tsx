import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Dumbbell } from "lucide-react";
import { toast } from "sonner";
import { mobileToEmail } from "@/lib/gym";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  ssr: false,
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [setupMode, setSetupMode] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard", replace: true });
  }, [user, loading, navigate]);

  // Detect if owner is already set up: try a sign-in; if "user not found" we offer setup.
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!mobile.trim() || !password) { toast.error("Enter mobile and password"); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    setBusy(true);
    const email = mobileToEmail(mobile);
    try {
      if (setupMode) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        toast.success("Owner account created. Signing in…");
        const { error: si } = await supabase.auth.signInWithPassword({ email, password });
        if (si) throw si;
        navigate({ to: "/dashboard", replace: true });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/dashboard", replace: true });
      }
    } catch (err: any) {
      toast.error(err.message || "Authentication failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-secondary text-secondary-foreground">
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,oklch(0.55_0.22_27/0.3),transparent_60%)]" />
        <div className="relative flex items-center gap-3">
          <div className="size-12 rounded-md bg-primary grid place-items-center"><Dumbbell className="size-6" /></div>
          <span className="font-display tracking-widest text-lg">THE FITNESS CONNECTION</span>
        </div>
        <div className="relative">
          <h2 className="font-display text-5xl tracking-tight leading-tight">Owner<br/>Portal.</h2>
          <p className="mt-4 text-secondary-foreground/70 max-w-sm">Secure access to manage your members, payments, and gym operations.</p>
        </div>
        <div className="relative text-xs uppercase tracking-widest text-secondary-foreground/40">Premium Gym Management</div>
      </div>

      <div className="flex items-center justify-center p-6 bg-background text-foreground">
        <Card className="w-full max-w-md p-8">
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="size-10 rounded-md bg-primary grid place-items-center text-primary-foreground"><Dumbbell className="size-5" /></div>
            <span className="font-display tracking-widest text-sm">THE FITNESS CONNECTION</span>
          </div>
          <h1 className="font-display text-3xl tracking-tight">{setupMode ? "Create Owner Account" : "Owner Login"}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {setupMode ? "First-time setup. Choose a mobile and password." : "Sign in with your mobile number and password."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label>Mobile Number</Label>
              <Input value={mobile} onChange={e => setMobile(e.target.value)} placeholder="10-digit mobile" inputMode="numeric" required />
            </div>
            <div className="space-y-2">
              <Label>Password</Label>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} />
            </div>
            <Button type="submit" disabled={busy} className="w-full" size="lg">
              {busy ? "Please wait…" : setupMode ? "Create Account" : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            <button type="button" className="underline hover:text-foreground" onClick={() => setSetupMode(v => !v)}>
              {setupMode ? "Back to sign in" : "First time? Set up owner account"}
            </button>
          </div>
          <div className="mt-4 text-center text-sm">
            <Link to="/register" className="text-primary hover:underline">Public Member Registration →</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
