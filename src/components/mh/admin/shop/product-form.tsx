import { NativeSelect } from "@/components/ui/native-fields";
import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

export type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  category: "apparel" | "jewelry" | "music" | "digital";
  digital: boolean;
  price: string;
  mediaId: string | null;
  description: string;
  featured: boolean;
  stockQuantity: number | null;
  status: "draft" | "active" | "archived";
};
export type AdminProductDraft = Omit<AdminProduct, "id"> & { id?: string };

export function ProductForm({
  initialValue,
  saving,
  onSubmit,
  onCancel,
}: {
  initialValue: AdminProductDraft;
  saving: boolean;
  onSubmit: (value: AdminProductDraft, file: File | null) => Promise<boolean>;
  onCancel: () => void;
}) {
  const t = useStore((store) => store.t);
  const [product, setProduct] = useState(initialValue);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file =
      (event.currentTarget.elements.namedItem("product-image") as HTMLInputElement | null)
        ?.files?.[0] ?? null;
    if (await onSubmit(product, file))
      setProduct({
        slug: "",
        name: "",
        category: "apparel",
        digital: false,
        price: "0.00",
        mediaId: null,
        description: "",
        featured: false,
        stockQuantity: 0,
        status: "draft",
      });
  };

  return (
    <form
      className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
      onSubmit={(event) => void submit(event)}
    >
      <label className="text-sm">
        {t("admin.shopName")}
        <Input
          required
          maxLength={160}
          value={product.name}
          onChange={(event) => setProduct((current) => ({ ...current, name: event.target.value }))}
        />
      </label>
      <label className="text-sm">
        {t("admin.shopSlug")}
        <Input
          required
          maxLength={60}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          value={product.slug}
          onChange={(event) => setProduct((current) => ({ ...current, slug: event.target.value }))}
        />
      </label>
      <label className="text-sm">
        {t("admin.shopCategory")}
        <NativeSelect
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
          value={product.category}
          onChange={(event) => {
            const category = event.target.value as AdminProduct["category"];
            setProduct((current) => ({
              ...current,
              category,
              digital: category === "digital",
              stockQuantity: category === "digital" ? null : 0,
            }));
          }}
        >
          <option value="apparel">{t("admin.shopApparel")}</option>
          <option value="jewelry">{t("admin.shopJewelry")}</option>
          <option value="music">{t("admin.shopMusic")}</option>
          <option value="digital">{t("admin.shopDigital")}</option>
        </NativeSelect>
      </label>
      <label className="text-sm">
        {t("admin.shopPrice")}
        <Input
          required
          type="number"
          min="0"
          max="99999999.99"
          step="0.01"
          value={product.price}
          onChange={(event) => setProduct((current) => ({ ...current, price: event.target.value }))}
        />
        <span className="text-xs text-muted-foreground">USD</span>
      </label>
      {!product.digital && (
        <label className="text-sm">
          {t("admin.shopStock")}
          <Input
            type="number"
            min="0"
            step="1"
            placeholder={t("admin.shopUnlimited")}
            value={product.stockQuantity ?? ""}
            onChange={(event) =>
              setProduct((current) => ({
                ...current,
                stockQuantity: event.target.value === "" ? null : Number(event.target.value),
              }))
            }
          />
        </label>
      )}
      <label className="text-sm">
        {t("admin.shopState")}
        <NativeSelect
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
          value={product.status}
          onChange={(event) =>
            setProduct((current) => ({
              ...current,
              status: event.target.value as AdminProduct["status"],
            }))
          }
        >
          <option value="draft">{t("admin.shopDraft")}</option>
          <option value="active">{t("admin.shopActive")}</option>
          <option value="archived">{t("admin.shopArchived")}</option>
        </NativeSelect>
      </label>
      <label className="text-sm sm:col-span-2">
        {t("admin.shopDescription")}
        <Textarea
          maxLength={10000}
          value={product.description}
          onChange={(event) =>
            setProduct((current) => ({ ...current, description: event.target.value }))
          }
        />
      </label>
      <label className="text-sm">
        {t("admin.shopImage")}
        <Input name="product-image" type="file" accept="image/jpeg,image/webp" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={product.featured}
          onCheckedChange={(checked) =>
            setProduct((current) => ({ ...current, featured: checked === true }))
          }
        />
        {t("admin.shopFeatured")}
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={saving}>
          {product.id ? t("admin.shopSave") : t("admin.shopCreate")}
        </Button>
        {product.id && (
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("admin.shopCancelEdit")}
          </Button>
        )}
      </div>
    </form>
  );
}
