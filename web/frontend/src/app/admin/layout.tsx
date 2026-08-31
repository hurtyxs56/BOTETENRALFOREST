"use client";

import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { AuthProvider } from "@/components/AuthProvider";
import { Sidebar, ADMIN_NAV } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const title = useMemo(() => {
    const match = [...ADMIN_NAV].reverse().find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
    return match?.label || "Panel administracyjny";
  }, [pathname]);

  return (
    <AuthProvider required staff>
      <div className="flex min-h-screen">
        <Sidebar variant="admin" open={open} onClose={() => setOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar title={title} onMenu={() => setOpen(true)} />
          <main className="flex-1 p-4 lg:p-6">{children}</main>
        </div>
      </div>
    </AuthProvider>
  );
}
