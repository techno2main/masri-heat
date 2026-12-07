export type ExclusiveSlide = {
  id: string;
  title: string;
  description: string;
  image: string;
  mediaUrl?: string | undefined;
  mediaType: "image" | "video";
  duration?: string | undefined;
};
