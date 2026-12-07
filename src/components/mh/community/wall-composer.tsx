import type { ChangeEvent, RefObject } from "react";
import { ImagePlus, Video, X } from "lucide-react";
import type { Member, GalleryCategory } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { Avatar } from "@/components/mh/members/avatar";
import { EmojiPicker } from "@/components/mh/community/emoji-picker";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NativeInput } from "@/components/ui/native-fields";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function WallComposer({
  me,
  text,
  setText,
  image,
  setImage,
  imageFile,
  setImageFile,
  mediaType,
  textRef,
  fileRef,
  category,
  setCategory,
  categories,
  lang,
  t,
  onFile,
  onPublish,
}: {
  me: Member;
  text: string;
  setText: (value: string) => void;
  image: string | null;
  setImage: (value: string | null) => void;
  imageFile: File | null;
  setImageFile: (value: File | null) => void;
  mediaType: "image" | "video";
  textRef: RefObject<HTMLTextAreaElement | null>;
  fileRef: RefObject<HTMLInputElement | null>;
  category: string;
  setCategory: (value: string) => void;
  categories: GalleryCategory[];
  lang: string;
  t: StoreContextValue["t"];
  onFile: (file: File | undefined) => void;
  onPublish: () => void;
}) {
  return (
    <div className="mb-6 rounded-xl border border-primary/30 bg-card p-4">
      <div className="flex gap-3">
        <Avatar member={me} />
        <Textarea
          ref={textRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t("wall.placeholder")}
          aria-label={t("wall.placeholder")}
          className="min-h-20 resize-none"
        />
      </div>
      {image && (
        <div className="relative mt-3">
          {mediaType === "video" ? (
            <video
              src={image}
              controls
              controlsList="nodownload"
              playsInline
              preload="none"
              className="max-h-64 w-full rounded-lg"
            />
          ) : (
            <img src={image} alt="" className="max-h-64 w-full rounded-lg object-cover" />
          )}
          <Button
            size="icon"
            variant="secondary"
            className="absolute right-2 top-2"
            onClick={() => {
              setImage(null);
              setImageFile(null);
            }}
            aria-label={t("creation.removeMedia")}
          >
            <X />
          </Button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <NativeInput
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.mp4,.webm"
          className="hidden"
          onChange={(event: ChangeEvent<HTMLInputElement>) => onFile(event.target.files?.[0])}
        />
        <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
          {mediaType === "video" ? <Video /> : <ImagePlus />} {t("wall.addMedia")}
        </Button>
        <EmojiPicker field={textRef} value={text} onChange={setText} />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-8 w-40" aria-label={t("wall.category")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {categories.map((item) => (
              <SelectItem key={item.slug} value={item.slug}>
                {lang === "fr" ? item.titleFr : item.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex-1" />
        <Button onClick={onPublish} disabled={!text.trim() || !category} className="bg-gold">
          {t("wall.publish")}
        </Button>
      </div>
    </div>
  );
}
