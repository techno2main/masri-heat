import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store-context";
import {
  ConfirmationContext,
  type ConfirmAction,
  type ConfirmationOptions,
} from "./confirmation-context";

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const t = useStore((store) => store.t);
  const [request, setRequest] = useState<ConfirmationOptions | null>(null);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmAction>((options = {}) => {
    return new Promise((resolve) => {
      resolveRef.current?.(false);
      resolveRef.current = resolve;
      setRequest(options);
    });
  }, []);

  const finish = (confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
    setRequest(null);
  };

  return (
    <ConfirmationContext.Provider value={confirm}>
      {children}
      <Dialog open={request !== null} onOpenChange={(open) => !open && finish(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("common.confirmTitle")}</DialogTitle>
            <DialogDescription>
              {request?.description ?? t("common.confirmAction")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => finish(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant={request?.destructive ? "destructive" : "default"}
              onClick={() => finish(true)}
            >
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmationContext.Provider>
  );
}
