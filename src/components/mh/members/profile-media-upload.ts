import { api } from "@/lib/api/client";

export async function uploadProfileCrop(canvas: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error("Image encoding failed"))),
      "image/jpeg",
      0.88,
    ),
  );
  const data = new FormData();
  data.append("file", blob, `${name}.jpg`);
  return (await api.form<{ id: string }>("/media", data)).id;
}
