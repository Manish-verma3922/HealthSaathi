// Writes robots.txt and sitemap.xml into the build so Google can find every public page.
// The site address comes from VITE_SITE_URL, or Vercel's production domain when building there.
// Doctor profile pages are added when the API can be reached during the build.
import { writeFile } from "node:fs/promises";
import path from "node:path";

const PUBLIC_PAGES = [
  ["/", "daily", "1.0"],
  ["/doctors", "daily", "0.9"],
  ["/medicines", "daily", "0.9"],
  ["/lab-tests", "weekly", "0.8"],
  ["/home-care", "weekly", "0.8"],
  ["/ambulance", "weekly", "0.8"],
  ["/blood", "weekly", "0.7"],
  ["/care-plans", "weekly", "0.7"],
  ["/ayushman-hospitals", "weekly", "0.7"],
  ["/ai-assistant", "monthly", "0.6"],
  ["/partners", "monthly", "0.6"],
  ["/about", "monthly", "0.5"],
  ["/help", "monthly", "0.5"],
  ["/contact", "monthly", "0.4"],
  ["/privacy", "yearly", "0.2"],
  ["/terms", "yearly", "0.2"],
  ["/refund-policy", "yearly", "0.2"],
  ["/shipping-policy", "yearly", "0.2"],
];

// Signed-in areas have nothing for search engines.
const PRIVATE_PATHS = ["/admin", "/profile", "/my-orders", "/my-appointments", "/checkout", "/cart", "/consultation/", "/doctor$", "/store/", "/delivery$", "/lab/dashboard", "/earnings", "/wallet", "/family", "/health-records", "/notifications", "/track/"];

export const siteUrl = (env) => {
  const raw = env.VITE_SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return raw.trim().replace(/\/+$/, "");
};

const escapeXml = (value) => value.replace(/[<>&'"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[char]));

const fetchDoctorIds = async (apiBase) => {
  if (!apiBase || /localhost|127\.0\.0\.1/.test(apiBase)) return [];
  try {
    const response = await fetch(`${apiBase.replace(/\/+$/, "")}/doctors`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return [];
    const { doctors = [] } = await response.json();
    return doctors.map((doctor) => doctor.id ?? doctor._id).filter(Boolean);
  } catch {
    return [];
  }
};

export const buildRobots = (site) => [
  "User-agent: *",
  "Allow: /",
  ...PRIVATE_PATHS.map((item) => `Disallow: ${item}`),
  ...(site ? ["", `Sitemap: ${site}/sitemap.xml`] : []),
  "",
].join("\n");

export const buildSitemap = (site, doctorIds = [], today = new Date().toISOString().slice(0, 10)) => {
  const entries = [
    ...PUBLIC_PAGES.map(([page, changefreq, priority]) => ({ loc: `${site}${page}`, changefreq, priority })),
    ...doctorIds.map((id) => ({ loc: `${site}/doctors/${id}`, changefreq: "weekly", priority: "0.6" })),
  ];
  const urls = entries.map(({ loc, changefreq, priority }) =>
    `  <url><loc>${escapeXml(loc)}</loc><lastmod>${today}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
};

// Vite plugin: runs once at the end of `vite build`.
export const seoFiles = (env) => {
  let outDir = "dist";
  return {
    name: "health-saathi-seo-files",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const site = siteUrl(env);
      await writeFile(path.join(outDir, "robots.txt"), buildRobots(site));
      if (!site) {
        console.warn("[seo] Set VITE_SITE_URL to also write sitemap.xml.");
        return;
      }
      const doctorIds = await fetchDoctorIds(env.VITE_API_BASE_URL);
      await writeFile(path.join(outDir, "sitemap.xml"), buildSitemap(site, doctorIds));
      console.log(`[seo] sitemap.xml written with ${PUBLIC_PAGES.length + doctorIds.length} pages.`);
    },
  };
};
