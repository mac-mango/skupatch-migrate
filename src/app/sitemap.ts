import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const BASE_URL = "https://migrate.skupatch.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [
    {
      url: `${BASE_URL}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${BASE_URL}/woocommerce-to-shopify-csv-converter`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/shopify-301-redirect-csv-generator`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
  ];
}
