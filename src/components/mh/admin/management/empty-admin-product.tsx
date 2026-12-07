import { type AdminProductDraft } from "@/components/mh/admin/shop/product-form";

export const emptyAdminProduct = (): AdminProductDraft => ({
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
