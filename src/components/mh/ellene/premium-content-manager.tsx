import { useEffect, useState } from "react";
import { type StoreContextValue } from "@/lib/store-context";
import { PremiumItem } from "@/data/types";
import { api } from "@/lib/api/client";
import { PremiumContentForm } from "@/components/mh/ellene/premium-content-form";

export function PremiumContentManager({
  refresh,
  t,
}: {
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  const [items, setItems] = useState<PremiumItem[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void api
      .get<PremiumItem[]>("/admin/premium-items")
      .then(setItems)
      .catch(() => setFailed(true));
  }, []);
  const updateItem = (saved: PremiumItem) => {
    setItems((current) => {
      const index = current.findIndex((item) => item.id === saved.id);
      if (index < 0) return [saved, ...current];
      return current.map((item) => (item.id === saved.id ? saved : item));
    });
    void refresh();
  };

  return (
    <section className="space-y-3">
      <h3 className="font-display text-lg font-semibold text-gold">
        {t("ellene.manageExclusive")}
      </h3>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("ellene.manageLoadFailed")}
        </p>
      )}
      <PremiumContentForm refresh={refresh} t={t} onSaved={updateItem} />
      {items.map((item) => (
        <PremiumContentForm
          key={item.id}
          item={item}
          refresh={refresh}
          t={t}
          onSaved={updateItem}
        />
      ))}
    </section>
  );
}
