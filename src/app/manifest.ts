import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Futbol Akademisi — Yoklama & Aidat",
    short_name: "Akademi",
    description: "Grup yoklamaları, sporcu yönetimi ve aylık aidat takibi",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#059669",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}