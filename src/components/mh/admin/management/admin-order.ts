export type AdminOrder = {
  id: string;
  paymentStatus: "pending" | "paid" | "refunded" | "cancelled";
  fulfillmentStatus: "unfulfilled" | "processing" | "shipped" | "completed";
  total: string;
  currency: string;
  placedAt: string;
  member: { displayName: string; username: string };
  hasPhysical: boolean;
  items: { name: string; unitPrice: string; quantity: number; digital: boolean }[];
};
