import { useEffect } from "react";
import { toast } from "sonner";
import { loadAdminTabData } from "@/lib/store/admin/admin-api";
import type { AdminStore } from "@/lib/store/admin/admin-store";
import { apiErrorText } from "@/lib/api/client";

export function useAdminTabData(
  activeTab: string,
  isAdmin: boolean,
  t: AdminStore["t"],
  update: AdminStore["update"],
) {
  useEffect(() => {
    if (!isAdmin || !["events", "polls", "home", "stats"].includes(activeTab)) return;
    let active = true;
    void loadAdminTabData(activeTab)
      .then((data) => {
        if (active) update((current) => ({ ...current, ...data }));
      })
      .catch((error: unknown) => toast.error(apiErrorText(t, error)));
    return () => {
      active = false;
    };
  }, [activeTab, isAdmin, t, update]);
}
