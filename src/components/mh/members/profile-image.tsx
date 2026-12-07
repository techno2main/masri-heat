import { NativeInput } from "@/components/ui/native-fields";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store-context";
import { Label } from "@/components/ui/label";
import { Expand } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";

export function ProfileImage({
  current,
  fallback,
  kind,
  onChange,
  onBusy,
}: {
  current?: string | null;
  fallback?: ReactNode;
  kind: "avatar" | "banner";
  onChange: (image: HTMLCanvasElement | null) => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useStore((store) => store.t);
  const [file, setFile] = useState<File>();
  const [source, setSource] = useState<HTMLImageElement>();
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const picker = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [expanded, setExpanded] = useState(false);
  const avatar = kind === "avatar";
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setSource(img);
    img.onerror = () => {
      setError(true);
      onBusy(false);
    };
    img.src = url;
    return () => {
      img.onload = img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file, onBusy]);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !source || !ctx) return;
    const scale = Math.max(el.width / source.naturalWidth, el.height / source.naturalHeight) * zoom;
    const w = el.width / scale;
    const h = el.height / scale;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, el.width, el.height);
    ctx.drawImage(
      source,
      ((source.naturalWidth - w) * x) / 100,
      ((source.naturalHeight - h) * y) / 100,
      w,
      h,
      0,
      0,
      el.width,
      el.height,
    );
    onChange(el);
    onBusy(false);
  }, [source, zoom, x, y, onChange, onBusy]);
  return (
    <section className="min-w-0 space-y-2 sm:col-span-3">
      <Label htmlFor={kind}>{t(avatar ? "profile.avatarImage" : "profile.bannerImage")}</Label>
      {!source &&
        (current && !avatar ? (
          <TooltipProvider delayDuration={150}>
            <Tooltip open={expanded} onOpenChange={setExpanded}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={t("profile.expandBanner")}
                  className="relative block w-full overflow-hidden rounded-md"
                  onClick={() => setExpanded(true)}
                >
                  <img src={current} alt="" className="h-14 w-full object-cover" />
                  <span className="absolute right-2 bottom-1 rounded bg-black/70 p-1 text-white">
                    <Expand size={16} aria-hidden="true" />
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent
                collisionPadding={12}
                className="w-[min(34rem,90vw)] bg-background p-1"
              >
                <img
                  src={current}
                  alt={t("profile.bannerPreview")}
                  className="max-h-[40dvh] w-full rounded object-contain"
                />
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : current ? (
          <img
            src={current}
            alt={t(avatar ? "profile.avatarPreview" : "profile.bannerPreview")}
            className="mx-auto size-14 rounded-full object-cover"
          />
        ) : (
          <div className="flex justify-center">{fallback}</div>
        ))}
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full"
        onClick={() => picker.current?.click()}
      >
        {t(avatar ? "profile.chooseAvatar" : "profile.chooseBanner")}
      </Button>
      <NativeInput
        hidden
        ref={picker}
        id={kind}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const next = event.target.files?.[0];
          if (!next) return;
          event.target.value = "";
          setSource(undefined);
          onChange(null);
          setFile(undefined);
          const invalid =
            next.size > 12 * 1024 * 1024 ||
            !["image/jpeg", "image/png", "image/webp"].includes(next.type);
          setError(invalid);
          onBusy(!invalid);
          if (!invalid) {
            setZoom(1);
            setX(50);
            setY(50);
            setFile(next);
          }
        }}
      />
      {error && <p role="alert">{t("profile.imageError")}</p>}
      {source && (
        <>
          <canvas
            ref={canvas}
            width={avatar ? 512 : 1500}
            height={avatar ? 512 : 450}
            className={avatar ? "mx-auto w-32 rounded-full" : "w-full rounded-md"}
          />
          {(
            [
              { key: "profile.zoom", value: zoom, set: setZoom, min: 1, max: 4, step: 0.05 },
              { key: "profile.horizontal", value: x, set: setX, min: 0, max: 100, step: 1 },
              { key: "profile.vertical", value: y, set: setY, min: 0, max: 100, step: 1 },
            ] as const
          ).map((item) => (
            <label key={item.key} className="block text-sm">
              {t(item.key)}
              <NativeInput
                type="range"
                className="block min-h-11 w-full"
                min={item.min}
                max={item.max}
                step={item.step}
                value={item.value}
                onChange={(e) => item.set(Number(e.target.value))}
              />
            </label>
          ))}
        </>
      )}
    </section>
  );
}
