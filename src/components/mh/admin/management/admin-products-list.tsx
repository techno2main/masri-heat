import type { TranslationKey } from "@/i18n/en";
import type { AdminProduct } from "@/components/mh/admin/shop/product-form";
import { NativeSelect } from "@/components/ui/native-fields";
import { Button } from "@/components/ui/button";

export function AdminProductsList({
  products,
  category,
  productStatus,
  t,
  onCategoryChange,
  onStatusFilterChange,
  onEdit,
  onStatusChange,
}: {
  products: AdminProduct[];
  category: string;
  productStatus: string;
  t: (key: TranslationKey) => string;
  onCategoryChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onEdit: (product: AdminProduct) => void;
  onStatusChange: (product: AdminProduct, status: AdminProduct["status"]) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <NativeSelect
          aria-label={t("admin.shopCategory")}
          className="h-10 rounded-md border border-input bg-background px-3"
          value={category}
          onChange={(event) => onCategoryChange(event.target.value)}
        >
          <option value="all">{t("admin.shopAllCategories")}</option>
          <option value="apparel">{t("admin.shopApparel")}</option>
          <option value="jewelry">{t("admin.shopJewelry")}</option>
          <option value="music">{t("admin.shopMusic")}</option>
          <option value="digital">{t("admin.shopDigital")}</option>
        </NativeSelect>
        <NativeSelect
          aria-label={t("admin.shopState")}
          className="h-10 rounded-md border border-input bg-background px-3"
          value={productStatus}
          onChange={(event) => onStatusFilterChange(event.target.value)}
        >
          <option value="all">{t("admin.shopAllStates")}</option>
          <option value="draft">{t("admin.shopDraft")}</option>
          <option value="active">{t("admin.shopActive")}</option>
          <option value="archived">{t("admin.shopArchived")}</option>
        </NativeSelect>
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {products.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <strong>{item.name}</strong>
              <p className="text-sm text-muted-foreground">
                {item.slug} · {item.category} · {item.price} USD ·{" "}
                {t(
                  `admin.shop${item.status.replace(/^./, (letter) => letter.toUpperCase())}` as TranslationKey,
                )}{" "}
                ·{" "}
                {item.stockQuantity === null
                  ? t("admin.shopUnlimited")
                  : `${item.stockQuantity} ${t("admin.shopStockUnits")}`}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => onEdit(item)}>
                {t("admin.shopEdit")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  onStatusChange(item, item.status === "archived" ? "draft" : "archived")
                }
              >
                {t(item.status === "archived" ? "admin.shopRestore" : "admin.shopArchive")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
