import { createContext, useContext } from "react";

export type ConfirmationOptions = { description?: string; destructive?: boolean };
export type ConfirmAction = (options?: ConfirmationOptions) => Promise<boolean>;

export const ConfirmationContext = createContext<ConfirmAction | null>(null);

export function useConfirmAction() {
  const confirm = useContext(ConfirmationContext);
  if (!confirm) throw new Error("useConfirmAction must be used within ConfirmationProvider");
  return confirm;
}
