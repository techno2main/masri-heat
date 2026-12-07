import { useCallback, useEffect, useState } from "react";
import { scrollToAndHighlight } from "@/lib/use-hash-highlight";
import { api, apiErrorText } from "@/lib/api/client";
import { TranslationKey } from "@/i18n/en";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import {
  ProductForm,
  type AdminProduct,
  type AdminProductDraft,
} from "@/components/mh/admin/shop/product-form";
import { AdminOrder } from "@/components/mh/admin/management/admin-order";
import { AdminOrderRow } from "@/components/mh/admin/management/admin-order-row";
import { emptyAdminProduct } from "@/components/mh/admin/management/empty-admin-product";
import { AdminProductsList } from "@/components/mh/admin/management/admin-products-list";

export function AdminShopPanel({
  t,
  lang,
  focusOrderId,
  refreshNotificationCounts,
}: {
  t: (key: TranslationKey) => string;
  lang: string;
  focusOrderId: string;
  refreshNotificationCounts: () => Promise<void>;
}) {
  const confirm = useConfirmAction();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [product, setProduct] = useState<AdminProductDraft>(emptyAdminProduct());
  const [category, setCategory] = useState("all");
  const [productStatus, setProductStatus] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState(focusOrderId ? "paid" : "all");
  const [fulfillmentFilter, setFulfillmentFilter] = useState("all");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const loadProducts = useCallback(async () => {
    const productPage = await api.getPage<AdminProduct>(
      `/admin/products?per_page=50${category === "all" ? "" : `&category=${category}`}${productStatus === "all" ? "" : `&status=${productStatus}`}`,
    );
    setProducts(productPage.data);
  }, [category, productStatus]);
  const loadOrders = useCallback(async () => {
    const orderPage = await (focusOrderId
      ? api
          .get<AdminOrder>(`/admin/orders/${encodeURIComponent(focusOrderId)}`)
          .then((order) => ({ data: [order] }))
      : api.getPage<AdminOrder>(
          `/admin/orders?per_page=100${paymentFilter === "all" ? "" : `&payment_status=${paymentFilter}`}${fulfillmentFilter === "all" ? "" : `&fulfillment_status=${fulfillmentFilter}`}`,
        ));
    setOrders(orderPage.data);
  }, [focusOrderId, fulfillmentFilter, paymentFilter]);
  const load = useCallback(async () => {
    await Promise.all([loadProducts(), loadOrders()]);
  }, [loadOrders, loadProducts]);
  useEffect(() => {
    void load().catch((reason: unknown) => setError(apiErrorText(t, reason)));
  }, [load, t]);
  useEffect(() => {
    if (!focusOrderId || orders.length === 0) return undefined;
    const target = document.getElementById(`admin-order-${focusOrderId}`);
    if (target) return scrollToAndHighlight(target);
    return undefined;
  }, [focusOrderId, orders]);
  const submitProduct = async (value: AdminProductDraft, file: File | null) => {
    if (saving) return false;
    if (!(await confirm())) return false;
    setSaving(true);
    setError("");
    try {
      let mediaId = value.mediaId;
      if (file) {
        const form = new FormData();
        form.set("file", file);
        mediaId = (await api.form<{ id: string }>("/media", form)).id;
      }
      const { id, ...fields } = value;
      const payload = {
        ...fields,
        mediaId,
        stockQuantity: value.digital ? null : value.stockQuantity,
      };
      if (id) await api.patch(`/admin/products/${id}`, payload);
      else await api.post("/admin/products", payload);
      await loadProducts();
      setProduct(emptyAdminProduct());
      return true;
    } catch (reason) {
      setError(apiErrorText(t, reason));
      return false;
    } finally {
      setSaving(false);
    }
  };
  const progress = async (order: AdminOrder) => {
    const next: Partial<Record<AdminOrder["fulfillmentStatus"], AdminOrder["fulfillmentStatus"]>> =
      {
        unfulfilled: "processing",
        processing: order.hasPhysical ? "shipped" : "completed",
        shipped: "completed",
      };
    if (order.fulfillmentStatus === "unfulfilled" && !order.hasPhysical)
      next.unfulfilled = "completed";
    const status = next[order.fulfillmentStatus];
    if (!status || !(await confirm())) return;
    try {
      const updated = await api.patch<AdminOrder>(`/admin/orders/${order.id}/fulfillment`, {
        status,
      });
      setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      await refreshNotificationCounts();
    } catch (reason) {
      setError(apiErrorText(t, reason));
    }
  };
  const changeStatus = async (item: AdminProduct, status: AdminProduct["status"]) => {
    if (!(await confirm({ destructive: status === "archived" }))) return;
    try {
      await api.patch(`/admin/products/${item.id}/status`, { status });
      await loadProducts();
    } catch (reason) {
      setError(apiErrorText(t, reason));
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("admin.shopProducts")}</h2>
        <ProductForm
          key={product.id ?? "new"}
          initialValue={product}
          saving={saving}
          onSubmit={submitProduct}
          onCancel={() => setProduct(emptyAdminProduct())}
        />
        <AdminProductsList
          products={products}
          category={category}
          productStatus={productStatus}
          t={t}
          onCategoryChange={setCategory}
          onStatusFilterChange={setProductStatus}
          onEdit={(item) => setProduct({ ...item })}
          onStatusChange={(item, status) => void changeStatus(item, status)}
        />
      </section>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("admin.shopOrders")}</h2>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {orders.map((order) => (
            <AdminOrderRow
              key={order.id}
              order={order}
              lang={lang}
              focused={focusOrderId === order.id}
              t={t}
              onProgress={(target) => void progress(target)}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
