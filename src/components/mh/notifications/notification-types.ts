import { Bell } from "lucide-react";

export type PendingOrder = {
  id: string;
  member: { displayName: string };
  placedAt: string;
  paymentStatus: string;
  fulfillmentStatus: string;
};

export type PendingModeration = {
  id: string;
  text: string;
  createdAt: string;
  authorName: string;
};

export type NotificationRow = {
  id: string;
  title: string;
  createdAt: string;
  link: string;
  section: string;
  read: boolean;
  notificationId?: string;
  Icon: typeof Bell;
};
