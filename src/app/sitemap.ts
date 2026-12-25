import type { MetadataRoute } from "next";
import { featureDetails } from "@/lib/features-detail";
import { guides } from "@/lib/guides";
import { SITE_URL } from "@/lib/seo";
import { toolsExtra } from "@/lib/tools-extra";

/** Solo pagine pubbliche: quelle private hanno `noindex` in next.config.ts. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "", "/features", "/tools", "/guide", "/docs", "/mcp", "/changelog", "/support", "/privacy", "/terms",
    ...featureDetails.map((f) => `/features/${f.slug}`),
    ...Object.keys(toolsExtra).map((slug) => `/tools/${slug}`),
  ];
  return [
    ...paths.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...guides.map((g) => ({ url: `${SITE_URL}/guide/${g.slug}`, lastModified: g.updated })),
  ];
}
