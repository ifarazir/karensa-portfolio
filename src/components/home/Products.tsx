"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { products } from "@/data/products";
import Reveal from "./Reveal";
import WindowBar from "./WindowBar";

export default function Products() {
  const t = useTranslations();
  const params = useParams();
  const locale = params.locale as string;
  const loc = (locale === "fa" ? "fa" : "en") as "fa" | "en";

  return (
    <section id="products" className="scroll-mt-16">
      <WindowBar label={t("windows.products")} />

      <div className="container-x py-16 sm:py-20">
        <Reveal className="max-w-2xl">
          <h2 className="text-balance text-4xl font-extrabold tracking-tighter sm:text-5xl">
            {t("products.title")}
          </h2>
          <p className="mt-4 text-balance text-muted-foreground">
            {t("products.subtitle")}
          </p>
        </Reveal>
      </div>

      <div className="divide-y divide-border border-t border-border">
        {products.map((product, i) => (
          <article
            key={product.slug}
            className="grid grid-cols-1 lg:grid-cols-12"
          >
            <Reveal
              className={`flex flex-col justify-center gap-6 p-8 sm:p-12 lg:col-span-5 ${
                i % 2 === 1 ? "lg:order-last" : ""
              }`}
            >
              <div className="flex items-center gap-4">
                <Image
                  src={product.logo}
                  alt=""
                  width={56}
                  height={56}
                  className="h-14 w-14 shrink-0"
                />
                <div>
                  <h3 className="text-3xl font-extrabold tracking-tight">
                    {product.name[loc]}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {product.kind[loc]}
                  </p>
                </div>
              </div>

              <p className="leading-relaxed text-foreground/85">
                {product.summary[loc]}
              </p>

              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {t("products.madeFor")}:{" "}
                </span>
                {product.audience.map((a) => a[loc]).join(loc === "fa" ? "، " : ", ")}
              </p>

              <Link
                href={`/${locale}/products/${product.slug}`}
                className="inline-flex w-fit items-center justify-center rounded-full px-6 py-3 text-sm font-semibold transition-opacity duration-200 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                style={{ backgroundColor: product.accent, color: product.accentInk }}
              >
                {t("products.open", { name: product.name[loc] })}
              </Link>
            </Reveal>

            <div
              className={`overflow-hidden border-t border-border bg-secondary/40 pt-8 ps-8 sm:pt-12 sm:ps-12 lg:col-span-7 lg:border-t-0 ${
                i % 2 === 1 ? "lg:border-e" : "lg:border-s"
              }`}
            >
              <Image
                src={product.hero.src}
                alt={product.hero.alt[loc]}
                width={2000}
                height={1250}
                sizes="(min-width: 1024px) 58vw, 100vw"
                className="h-auto w-full rounded-ss-xl border-s border-t border-border"
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
