export function PendingBadge({ count = 0 }: { count?: number | undefined }) {
  if (count <= 0) return null;
  return (
    <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
      {count}
    </span>
  );
}
