import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function UserNav() {
  const [email, setEmail] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      setEmail(s?.user?.email ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("signed out");
    navigate({ to: "/auth", replace: true });
  };

  if (!email) {
    return (
      <Link
        to="/auth"
        className="paper-card inline-flex h-10 items-center gap-2 px-4 text-sm hover:bg-secondary"
      >
        <UserRound size={14} /> sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-muted-foreground sm:inline">{email}</span>
      <button
        onClick={signOut}
        aria-label="sign out"
        className="paper-card grid h-10 w-10 place-items-center hover:bg-secondary"
      >
        <LogOut size={14} strokeWidth={1.6} />
      </button>
    </div>
  );
}