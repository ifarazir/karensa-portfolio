import { asLocale } from "@/lib/portal/access";

/**
 * Lets people install the portal to the home screen. iOS only allows web
 * push from an installed web app, so this is what makes notifications
 * possible on iPhone and iPad.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const fa = locale === "fa";
  const manifest = {
    id: `/${locale}/portal`,
    name: fa ? "پنل کارنسا" : "Karensa portal",
    short_name: fa ? "کارنسا" : "Karensa",
    lang: locale,
    dir: fa ? "rtl" : "ltr",
    start_url: `/${locale}/portal`,
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/brand/karensa-logo-120.png", sizes: "120x120", type: "image/png" },
      { src: "/brand/karensa-logo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
  return Response.json(manifest, {
    headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" },
  });
}
