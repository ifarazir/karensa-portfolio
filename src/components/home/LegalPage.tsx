import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Header from "@/components/home/Header";
import Footer from "@/components/home/Footer";
import WindowBar from "@/components/home/WindowBar";
import { locales, type Locale } from "@/i18n/request";
import { legalDoc } from "@/lib/legal";

type Kind = "privacy" | "terms";

const SITE_URL = "https://karensastudio.com";
const LINK_RE = /([\w.+-]+@[\w-]+\.[\w.]+|myaccount\.google\.com\/permissions)/g;

/** Turns email addresses and the Google permissions page into links. */
function linkify(text: string) {
  return text.split(LINK_RE).map((part, i) => {
    if (i % 2 === 0) return part;
    const href = part.includes("@") ? `mailto:${part}` : `https://${part}`;
    return (
      <a key={i} href={href} dir="ltr" className="font-medium text-foreground underline underline-offset-4">
        {part}
      </a>
    );
  });
}

export function legalStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function legalMetadata(kind: Kind, locale: string): Metadata {
  const doc = legalDoc(kind, locale);
  return {
    title: doc.title,
    description: doc.description,
    alternates: {
      canonical: `${SITE_URL}/${locale}/${kind}`,
      languages: { en: `${SITE_URL}/en/${kind}`, fa: `${SITE_URL}/fa/${kind}` },
    },
  };
}

export default function LegalPage({ kind, locale }: { kind: Kind; locale: string }) {
  if (!locales.includes(locale as Locale)) notFound();
  const doc = legalDoc(kind, locale);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <div className="framed">
          <WindowBar label={doc.title} />
          <article className="container-x py-12 sm:py-16">
            <div className="max-w-3xl">
              <h1 className="text-balance text-4xl font-extrabold tracking-tighter sm:text-5xl">{doc.title}</h1>
              <p className="faNum mt-4 text-sm text-muted-foreground">
                {doc.updatedLabel}: {doc.updated}
              </p>
              <p className="mt-8 text-lg leading-8 text-muted-foreground">{doc.intro}</p>

              <div className="mt-12 flex flex-col gap-10">
                {doc.sections.map((s, i) => (
                  <section key={s.title} aria-labelledby={`${kind}-${i}`}>
                    <h2 id={`${kind}-${i}`} className="text-xl font-bold tracking-tight">
                      <span className="faNum text-muted-foreground">{(i + 1).toLocaleString(locale === "fa" ? "fa-IR" : "en-US")}. </span>
                      {s.title}
                    </h2>
                    {s.body.length === 1 ? (
                      <p className="mt-3 leading-8 text-muted-foreground">{linkify(s.body[0])}</p>
                    ) : (
                      <ul className="mt-3 flex list-disc flex-col gap-2 ps-5 leading-8 text-muted-foreground marker:text-foreground/40">
                        {s.body.map((line) => (
                          <li key={line}>{linkify(line)}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
            </div>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}
