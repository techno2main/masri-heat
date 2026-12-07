import { useState } from "react";
import type { Member } from "@/data/types";
import { api, apiErrorText } from "@/lib/api/client";
import type { StoreContextValue } from "@/lib/store-context";
import type { ConfirmAction } from "@/components/mh/feedback/confirmation-context";

export function useMemberFavorites({
  confirm,
  t,
  update,
}: {
  confirm: ConfirmAction;
  t: StoreContextValue["t"];
  update: StoreContextValue["update"];
}) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [favoriteError, setFavoriteError] = useState(false);

  const toggleFavorite = async (member: Member) => {
    const adding = !member.isFavorite;
    const accepted = await confirm({
      description: t(adding ? "members.confirmAddFavorite" : "members.confirmRemoveFavorite"),
    });
    if (!accepted) return;

    setUpdatingId(member.id);
    setFavoriteError(false);
    try {
      const path = `/members/${encodeURIComponent(member.id)}/favorite`;
      if (adding) await api.put(path);
      else await api.delete(path);
      update((current) => ({
        ...current,
        membersData: current.membersData.map((item) =>
          item.id === member.id ? { ...item, isFavorite: adding } : item,
        ),
      }));
    } catch (error) {
      setFavoriteError(true);
      console.error("Unable to update member favorite", apiErrorText(t, error));
    } finally {
      setUpdatingId(null);
    }
  };

  return { toggleFavorite, updatingId, favoriteError };
}
