import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dumbbell, ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  ssr: false,
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard", replace: true });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-secondary text-secondary-foreground relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,oklch(0.55_0.22_27/0.25),transparent_50%)]" />
      <div className="relative max-w-5xl mx-auto px-6 py-20 md:py-32">
        <div className="flex items-center gap-3 mb-12">
          <div className="size-12 rounded-md bg-primary grid place-items-center"><Dumbbell className="size-6" /></div>
          <span className="font-display text-xl tracking-widest">THE FITNESS CONNECTION</span>
        </div>
        <h1 className="font-display text-5xl md:text-7xl tracking-tight leading-[1.05] max-w-3xl">
          Owner-grade gym <span className="text-primary">management</span>, built for speed.
        </h1>
        <p className="mt-6 text-lg text-secondary-foreground/70 max-w-xl">
          Memberships, payments, and renewals — all in one premium portal.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
            <Link to="/auth">Owner Login <ArrowRight className="ml-2 size-4" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="bg-transparent border-white/20 text-white hover:bg-white/10">
            <Link to="/register">Member Registration</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
