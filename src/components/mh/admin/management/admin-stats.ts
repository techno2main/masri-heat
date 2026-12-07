export type AdminStats = {
  membersByRole: Record<string, number>;
  membersByStatus: Record<string, number>;
  postsLast7Days: number;
  activePapyrusSubscribers: number;
  paidOrdersThisMonth: number;
  simulatedRevenueThisMonth: string;
  currency: string;
};
