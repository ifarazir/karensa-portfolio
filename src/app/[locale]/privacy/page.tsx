import type { Metadata } from "next";
import LegalPage, { legalMetadata, legalStaticParams } from "@/components/home/LegalPage";

type Props = { params: Promise<{ locale: string }> };

export const generateStaticParams = legalStaticParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return legalMetadata("privacy", (await params).locale);
}

export default async function Page({ params }: Props) {
  return <LegalPage kind="privacy" locale={(await params).locale} />;
}
