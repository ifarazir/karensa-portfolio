import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Header from "@/components/home/Header";
import Footer from "@/components/home/Footer";
import WindowBar from "@/components/home/WindowBar";
import Contact from "@/components/home/Contact";
import { locales, type Locale } from "@/i18n/request";
import { getProduct, products, type ProductLink } from "@/data/products";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export function generateStaticParams() {
  return locales.flatMap((locale) =>
    products.map((p) => ({ locale, slug: p.slug }))
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = getProduct(slug);
  if (!product) return {};
  const loc = (locale === "fa" ? "fa" : "en") as "fa" | "en";
  return {
    title: `${product.name[loc]}: ${product.kind[loc]} | Karensa Studio`,
    description: product.intro[loc],
  };
}

const toDigits = (n: number, loc: "fa" | "en") => {
  const s = String(n).padStart(2, "0");
  return loc === "fa" ? s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : s;
};

function CtaLink({
  link,
  loc,
  variant,
  accent,
  accentInk,
}: {
  link: ProductLink;
  loc: "fa" | "en";
  variant: "primary" | "ghost";
  accent: string;
  accentInk: string;
}) {
  const className =
    variant === "primary"
      ? "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-opacity duration-200 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      : "btn-ghost px-6 py-3";
  const style =
    variant === "primary" ? { backgroundColor: accent, color: accentInk } : undefined;
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
        {link.label[loc]}
        {/* External destination: the arrow says the link leaves this site. */}
        <ArrowUpRight aria-hidden className="h-4 w-4 rtl:-scale-x-100" />
      </a>
    );
  }
  return (
    <a href={link.href} className={className} style={style}>
      {link.label[loc]}
    </a>
  );
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as Locale)) notFound();
  const product = getProduct(slug);
  if (!product) notFound();

  const loc = (locale === "fa" ? "fa" : "en") as "fa" | "en";
  const t = await getTranslations({ locale });
  const sep = loc === "fa" ? "، " : ", ";
  const other = products.find((p) => p.slug !== product.slug);
  const accentVars = { "--p-accent": product.accent } as CSSProperties;

  return (
    <div className="flex min-h-screen flex-col" style={accentVars}>
      <Header />
      <main className="flex-1">
        <div className="framed divide-y divide-border">
          {/* Hero */}
          <section>
            <WindowBar label={`${t("windows.products")} / ${product.name[loc]}`} />
            <div className="container-x py-12 sm:py-16">
              <Link
                href={`/${locale}#products`}
                className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft aria-hidden className="h-4 w-4 rtl:-scale-x-100" />
                {t("products.back")}
              </Link>

              <div className="mt-10 grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <div className="flex items-center gap-3">
                    <Image src={product.logo} alt="" width={48} height={48} priority className="h-12 w-12" />
                    <div>
                      <p className="text-lg font-bold tracking-tight">{product.name[loc]}</p>
                      <p className="text-sm text-muted-foreground">{product.kind[loc]}</p>
                    </div>
                  </div>

                  <h1 className="mt-8 text-balance text-4xl font-extrabold leading-[1.1] tracking-tighter sm:text-5xl">
                    {product.headline[loc]}
                  </h1>
                  <p className="mt-6 text-pretty leading-relaxed text-foreground/85">
                    {product.intro[loc]}
                  </p>
                  <p className="mt-5 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{t("products.madeFor")}: </span>
                    {product.audience.map((a) => a[loc]).join(sep)}
                  </p>

                  <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <CtaLink link={product.primary} loc={loc} variant="primary" accent={product.accent} accentInk={product.accentInk} />
                    {product.secondary && (
                      <CtaLink link={product.secondary} loc={loc} variant="ghost" accent={product.accent} accentInk={product.accentInk} />
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Image
                      src={product.hero.src}
                      alt={product.hero.alt[loc]}
                      width={2000}
                      height={1250}
                      priority
                      fetchPriority="high"
                      sizes="(min-width: 1024px) 58vw, 100vw"
                      className="h-auto w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Modules: one row per real area of the product, screenshots alternate sides */}
          <section>
            <WindowBar label={t("products.modules")} />
            <div className="divide-y divide-border">
              {product.modules.map((m, i) => (
                <div key={m.title.en} className="grid grid-cols-1 lg:grid-cols-12">
                  <div className={`p-8 sm:p-12 lg:col-span-5 ${i % 2 === 1 ? "lg:order-last" : ""}`}>
                    <span className="faNum text-2xl font-extrabold text-[color:var(--p-accent)] dark:text-foreground/70">
                      {toDigits(i + 1, loc)}
                    </span>
                    <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{m.title[loc]}</h2>
                    <p className="mt-4 leading-relaxed text-foreground/85">{m.body[loc]}</p>
                    <ul className="mt-6 flex flex-col gap-2.5 text-sm">
                      {m.points.map((pt) => (
                        <li key={pt.en} className="flex items-start gap-3">
                          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 bg-[color:var(--p-accent)] dark:bg-foreground/60" />
                          <span>{pt[loc]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <figure
                    className={`border-t border-border bg-secondary/40 p-6 sm:p-10 lg:col-span-7 lg:border-t-0 ${
                      i % 2 === 1 ? "lg:border-e" : "lg:border-s"
                    }`}
                  >
                    <div className="overflow-hidden rounded-lg border border-border bg-card">
                      <Image
                        src={m.screen.src}
                        alt={m.screen.caption[loc]}
                        width={2000}
                        height={1250}
                        sizes="(min-width: 1024px) 58vw, 100vw"
                        className="h-auto w-full"
                      />
                    </div>
                    <figcaption className="mt-3 text-sm text-muted-foreground">{m.screen.caption[loc]}</figcaption>
                  </figure>
                </div>
              ))}
            </div>
          </section>

          {/* The one thing specific to this product, on an inverted band */}
          <section className="bg-foreground text-background">
            <div className="container-x py-16 sm:py-20">
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{product.flow.title[loc]}</h2>
              <p className="mt-4 max-w-2xl text-background/75">{product.flow.intro[loc]}</p>
              <ol
                className={`mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-background/15 bg-background/15 sm:grid-cols-2 ${
                  product.flow.steps.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-3"
                }`}
              >
                {product.flow.steps.map((s, i) => (
                  <li key={s.title.en} className="bg-foreground p-6">
                    <span className="faNum text-sm font-semibold text-background/60">{toDigits(i + 1, loc)}</span>
                    <p className="mt-2 text-lg font-bold">{s.title[loc]}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-background/75">{s.body[loc]}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Plans (Panjeh has real plans) or how pricing works (MagnetFood has no public list) */}
          {product.plans && (
            <section className="container-x py-16 sm:py-20">
              <h2 className="text-3xl font-extrabold tracking-tight">{product.plans.title[loc]}</h2>
              <p className="mt-3 max-w-2xl text-muted-foreground">{product.plans.intro[loc]}</p>
              {/* relative: keeps the sr-only caption inside the scroll box so it cannot widen the page */}
              <div className="relative mt-8 overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[34rem] border-collapse text-sm">
                  <caption className="sr-only">{product.plans.title[loc]}</caption>
                  <thead>
                    <tr className="bg-secondary/60">
                      <th scope="col" className="p-4 text-start font-semibold" />
                      {product.plans.names.map((n) => (
                        <th key={n.en} scope="col" className="p-4 text-center text-base font-bold">{n[loc]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {product.plans.rows.map((row) => (
                      <tr key={row.label.en} className="border-t border-border">
                        <th scope="row" className="p-4 text-start font-medium">{row.label[loc]}</th>
                        {row.values.map((v, j) => (
                          <td key={j} className="faNum p-4 text-center">
                            {typeof v === "boolean" ? (
                              v ? (
                                <>
                                  <span aria-hidden className="font-bold text-[color:var(--p-accent)] dark:text-foreground">✓</span>
                                  <span className="sr-only">{t("products.included")}</span>
                                </>
                              ) : (
                                <>
                                  <span aria-hidden className="inline-block h-px w-3 bg-muted-foreground align-middle" />
                                  <span className="sr-only">{t("products.notIncluded")}</span>
                                </>
                              )
                            ) : (
                              <span className="font-semibold">{v[loc]}</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">{product.plans.note[loc]}</p>
              {product.plans.link && (
                <a
                  href={product.plans.link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
                >
                  {product.plans.link.label[loc]}
                  <ArrowUpRight aria-hidden className="h-4 w-4 rtl:-scale-x-100" />
                </a>
              )}
            </section>
          )}

          {product.pricing && (
            <section className="container-x grid grid-cols-1 gap-8 py-16 sm:py-20 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="text-3xl font-extrabold tracking-tight">{product.pricing.title[loc]}</h2>
              </div>
              <div className="lg:col-span-7">
                <p className="leading-relaxed text-foreground/85">{product.pricing.intro[loc]}</p>
                <ul className="mt-5 flex flex-col gap-2.5 text-sm">
                  {product.pricing.items.map((it) => (
                    <li key={it.en} className="flex items-start gap-3">
                      <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 bg-[color:var(--p-accent)] dark:bg-foreground/60" />
                      <span>{it[loc]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* What is not built yet, said plainly */}
          <section className="container-x grid grid-cols-1 gap-8 py-16 sm:py-20 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-3xl font-extrabold tracking-tight">{product.roadmap.title[loc]}</h2>
              <p className="mt-3 text-muted-foreground">{product.roadmap.intro[loc]}</p>
            </div>
            <ul className="divide-y divide-dashed divide-border rounded-xl border border-dashed border-border lg:col-span-7">
              {product.roadmap.items.map((it) => (
                <li key={it.en} className="px-5 py-4 text-sm font-medium">{it[loc]}</li>
              ))}
            </ul>
          </section>

          {/* More real screens */}
          <section>
            <WindowBar label={t("products.gallery")} />
            <div className="container-x grid grid-cols-1 gap-8 py-12 sm:grid-cols-2 sm:py-16">
              {product.gallery.map((g) => (
                <figure key={g.src}>
                  <div className="overflow-hidden rounded-lg border border-border bg-card">
                    <Image
                      src={g.src}
                      alt={g.caption[loc]}
                      width={2000}
                      height={1250}
                      sizes="(min-width: 640px) 50vw, 100vw"
                      className="h-auto w-full"
                    />
                  </div>
                  <figcaption className="mt-3 text-sm text-muted-foreground">{g.caption[loc]}</figcaption>
                </figure>
              ))}
            </div>
          </section>

          {/* Stack, who builds it, and the other product */}
          <section className="container-x flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">{t("products.madeBy")}</p>
              <p className="mt-2 flex flex-wrap gap-1.5">
                <span className="sr-only">{t("products.stack")}: </span>
                {product.stack.map((s) => (
                  <span key={s} className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {s}
                  </span>
                ))}
              </p>
            </div>
            {other && (
              <Link
                href={`/${locale}/products/${other.slug}`}
                className="group flex items-center gap-3 rounded-xl border border-border p-3 pe-5 transition-colors hover:bg-secondary/60"
              >
                <Image src={other.logo} alt="" width={40} height={40} className="h-10 w-10" />
                <span>
                  <span className="block text-xs text-muted-foreground">{t("products.other")}</span>
                  <span className="block font-semibold">{other.name[loc]}</span>
                </span>
              </Link>
            )}
          </section>

          <Contact
            title={t("products.demoTitle", { name: product.name[loc] })}
            subtitle={t("products.demoSubtitle")}
            subject={product.demoSubject[loc]}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
