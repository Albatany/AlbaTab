import type { MetadataRoute } from "next";
import { describe } from "@/lib/seo/metadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AlbaTab: Bill Splitter oleh Albatany",
    short_name: "AlbaTab",
    description: describe("id", "/").description,
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0e0f0e",
    theme_color: "#0e0f0e",
    categories: ["finance", "food", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
