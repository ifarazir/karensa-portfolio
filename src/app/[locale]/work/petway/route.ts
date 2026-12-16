// Petway was taken off the portfolio for good. 410 Gone tells Google to drop
// the URL faster than a 404 would. This static segment wins over [slug].
export const dynamic = "force-static";

export function generateStaticParams() {
  return [{ locale: "fa" }, { locale: "en" }];
}

export function GET() {
  return new Response("Gone", {
    status: 410,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex, noarchive",
    },
  });
}
