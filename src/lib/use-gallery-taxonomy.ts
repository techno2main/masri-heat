import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, apiErrorText } from "@/lib/api/client";
import { useStore } from "@/lib/store-context";
import type { GalleryCategory, GalleryCollection } from "@/data/types";

type Section = "agora" | "gallery" | "sanctuary";

export function useGalleryTaxonomy(section: Section) {
  const t = useStore((store) => store.t);
  const [categories, setCategories] = useState<GalleryCategory[]>([]);
  const [collections, setCollections] = useState<GalleryCollection[]>([]);
  const reload = useCallback(async () => {
    try {
      const data = await api.get<{
        categories: GalleryCategory[];
        collections: GalleryCollection[];
      }>(`/gallery/taxonomy?section=${section}`);
      setCategories(data.categories);
      setCollections(data.collections);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  }, [section, t]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { categories, collections, reload };
}
