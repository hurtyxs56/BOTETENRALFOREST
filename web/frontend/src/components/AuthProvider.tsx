"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthContext, fetchMe, isStaff, logout, type AuthUser } from "@/lib/auth";

type Props = {
  children: ReactNode;
  required?: boolean;
  staff?: boolean;
};

export function AuthProvider({ children, required = false, staff = false }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchMe();
      setUser(next);
      setError(null);
    } catch (err) {
      setUser(null);
      setError(err instanceof Error ? err.message : "Nie udało się sprawdzić sesji");
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logout();
    } finally {
      setUser(null);
      router.replace("/login");
    }
  }, [router]);

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  useEffect(() => {
    if (loading || !required) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (staff && !isStaff(user.role)) {
      router.replace("/panel");
    }
  }, [loading, required, staff, user, router]);

  const value = useMemo(() => ({ user, loading, error, refresh, signOut }), [user, loading, error, refresh, signOut]);

  if (required && (loading || !user || (staff && !isStaff(user.role)))) {
    return (
      <AuthContext.Provider value={value}>
        <div className="grid min-h-screen place-items-center text-forest-moss">Sprawdzanie sesji…</div>
      </AuthContext.Provider>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
