import type {MetadataRoute} from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/app", "/start"].map((path) => ({url: `https://nuntio.finance${path}`, changeFrequency: "weekly", priority: path === "" ? 1 : 0.6}));
}
