import { X } from "lucide-react";

import { useStore } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
export function CreationPreview({
  preview,
  mediaType,
  onRemove,
}: {
  preview: string;
  mediaType: "image" | "video";
  onRemove: () => void;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  if (!preview) return null;
  return (
    <div className="relative mt-3 max-w-sm">
      {mediaType === "video" ? (
        <video
          src={preview}
          controls
          controlsList="nodownload"
          playsInline
          className="max-h-64 w-full rounded-lg"
        />
      ) : (
        <img
          src={preview}
          alt=""
          draggable={false}
          className="max-h-64 w-full rounded-lg object-cover"
        />
      )}
      <Button
        type="button"
        variant="secondary"
        size="icon"
        className="absolute right-2 top-2"
        aria-label={t("creation.removeMedia")}
        onClick={onRemove}
      >
        <X />
      </Button>
    </div>
  );
}
