import type { GalleryItem, Post } from "@/data/types";
import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import { fetchMembers } from "./public-api-utils";

export async function loadWallData(): Promise<Partial<State>> {
  const [posts, membersData] = await Promise.all([
    api.getPage<Post>("/posts?per_page=50"),
    fetchMembers(),
  ]);
  return {
    posts: posts.data,
    reacted: posts.data.filter((post) => post.reacted).map((post) => post.id),
    membersData,
  };
}

export async function loadGalleryData(): Promise<Partial<State>> {
  const [gallery, membersData] = await Promise.all([
    api.getPage<GalleryItem>("/gallery?per_page=50"),
    fetchMembers(),
  ]);
  return { gallery: gallery.data, membersData };
}

export async function loadMemberData(): Promise<Partial<State>> {
  const [posts, membersData] = await Promise.all([
    api.getPage<Post>("/posts?per_page=50"),
    fetchMembers(),
  ]);
  return {
    posts: posts.data,
    reacted: posts.data.filter((post) => post.reacted).map((post) => post.id),
    membersData,
  };
}
