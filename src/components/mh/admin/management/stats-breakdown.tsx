import { TranslationKey } from "@/i18n/en";

export function StatsBreakdown({
  title,
  values,
  t,
  prefix,
}: {
  title: string;
  values: Record<string, number>;
  t: (key: TranslationKey) => string;
  prefix: "role" | "admin.status";
}) {
  const knownKeys: Record<string, TranslationKey> = {
    member: "role.member",
    premium: "role.premium",
    admin: "role.admin",
    ellene: "role.ellene",
    active: "admin.status.active",
    suspended: "admin.status.suspended",
    removed: "admin.status.removed",
  };
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {Object.keys(values).length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("admin.statsEmpty")}</p>
      ) : (
        <ul className="space-y-2">
          {Object.entries(values).map(([key, count]) => (
            <li key={key} className="flex justify-between gap-3 text-sm">
              <span>{knownKeys[key] ? t(knownKeys[key]) : key}</span>
              <span className="font-medium tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
