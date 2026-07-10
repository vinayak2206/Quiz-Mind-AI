import { Navigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Brain } from "@phosphor-icons/react";

export default function Protected({ children }) {
  const { user } = useAuth();
  if (user === undefined) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Brain size={36} weight="fill" className="text-primary animate-pulse" />
          <p className="label-caps text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }
  if (user === null) return <Navigate to="/login" replace />;
  return children;
}
