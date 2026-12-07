import type { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import type { StoreContextValue } from "@/lib/store-context";
export function chooseCreationFile(
  next: File | undefined,
  t: StoreContextValue["t"],
  setFile: Dispatch<SetStateAction<File | null>>,
  setMediaType: Dispatch<SetStateAction<"image" | "video">>,
) {
  if (!next) return;
  const isVideo = next.type === "video/mp4" || next.type === "video/webm";
  const isImage = ["image/jpeg", "image/png", "image/webp"].includes(next.type);
  if (!isVideo && !isImage) {
    toast.error(t("creation.unsupportedMedia"));
    return;
  }
  if (next.size > (isVideo ? 35 : 10) * 1024 * 1024) {
    toast.error(t(isVideo ? "creation.videoTooLarge" : "wall.imageTooLarge"));
    return;
  }
  setFile(next);
  setMediaType(isVideo ? "video" : "image");
}
