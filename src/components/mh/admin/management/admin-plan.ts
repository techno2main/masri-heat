export type AdminPlan = {
  code: "monthly" | "annual";
  name: string;
  amount: string;
  currency: string;
  interval: "month" | "year";
  isActive: boolean;
};
