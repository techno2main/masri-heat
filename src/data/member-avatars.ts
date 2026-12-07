const MEMBER_AVATARS: Record<string, string> = {
  ellene: "/member-avatars/Ellene.jpeg",
  debbie: "/member-avatars/Debbie.jpeg",
  gigi: "/member-avatars/Gigi.jpeg",
  greg: "/member-avatars/Greg.jpeg",
  jazzy: "/member-avatars/Jazzy.jpeg",
  juliette: "/member-avatars/Juliette.jpeg",
  kelly: "/member-avatars/Kelly-Marie.jpeg",
  lisa: "/member-avatars/Lisa.jpeg",
  martissia: "/member-avatars/Martissia.jpeg",
  moni: "/member-avatars/Moni.jpeg",
  moha: "/member-avatars/Mohar.jpeg",
  monica: "/member-avatars/Monica.jpeg",
  morena: "/member-avatars/Morena.jpeg",
  nat: "/member-avatars/Nat.jpeg",
  pamela: "/member-avatars/Pamela.jpeg",
  ronald: "/member-avatars/Ronald.jpeg",
  sterling: "/member-avatars/Sterling.jpeg",
  swatta: "/member-avatars/Swatta.jpeg",
  sweetystar29: "/member-avatars/Sweetystar.jpeg",
  teresamiamor3: "/member-avatars/Teresa.jpeg",
};

const MEMBER_AVATAR_ALIASES: Record<string, string> = {
  teresa: "teresamiamor3",
  sweety: "sweetystar29",
};

function normalizedKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function withMemberAvatar<
  T extends { id: string; username?: string; displayName?: string; avatar?: string | null },
>(member: T): T {
  const isTys8n = [member.id, member.username ?? "", member.displayName ?? ""].some((value) =>
    ["tyson", "tys8n", "tys8njackson"].includes(normalizedKey(value)),
  );
  const avatarKey = [member.id, member.username ?? "", member.displayName ?? ""]
    .map(normalizedKey)
    .map((key) => MEMBER_AVATAR_ALIASES[key] ?? key)
    .find((key) => MEMBER_AVATARS[key]);
  const isMohar = [member.id, member.username ?? ""].some((value) =>
    ["moha", "moharmonees13"].includes(normalizedKey(value)),
  );

  return {
    ...member,
    ...(isMohar && "displayName" in member ? { displayName: "Mohar" } : {}),
    avatar: isTys8n ? member.avatar : avatarKey ? MEMBER_AVATARS[avatarKey]! : null,
  };
}
