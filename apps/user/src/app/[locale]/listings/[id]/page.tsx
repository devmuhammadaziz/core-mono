import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListingDetailClient } from "@/components/detail/ListingDetailClient";
import { getListingById, getSimilarListings } from "@/lib/data-access";
import { SITE_URL } from "@/lib/constants";

type PageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export async function generateMetadata({ params }: PageProps) {
  const { locale, id } = await params;
  const listing = await getListingById(id);
  if (!listing) return {};
  const t = await getTranslations({ locale, namespace: "detail" });
  return {
    title: listing.title,
    description: (listing.description || t("ogDescription")).slice(0, 160),
    alternates: {
      canonical: `${SITE_URL}/${locale}/listings/${id}`,
      languages: {
        ru: `${SITE_URL}/ru/listings/${id}`,
        kk: `${SITE_URL}/kk/listings/${id}`,
        en: `${SITE_URL}/en/listings/${id}`,
      },
    },
    openGraph: {
      title: listing.title,
      description: t("ogDescription"),
      images: listing.photos[0] ? [listing.photos[0]] : [],
    },
  };
}

export const revalidate = 60;

export default async function ListingDetailPage({ params }: PageProps) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const listing = await getListingById(id);
  if (!listing) notFound();
  const similar = await getSimilarListings(id, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Apartment",
    name: listing.title,
    description: listing.description,
    address: {
      "@type": "PostalAddress",
      addressLocality: listing.city,
      addressRegion: "Kazakhstan",
      streetAddress: listing.address,
    },
    ...(listing.area
      ? {
          floorSize: {
            "@type": "QuantitativeValue",
            value: listing.area,
            unitCode: "MTK",
          },
        }
      : {}),
    ...(listing.rooms ? { numberOfRooms: listing.rooms } : {}),
    photo: listing.photos,
    offers: {
      "@type": "Offer",
      price: listing.price,
      priceCurrency: "KZT",
      availability: "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ListingDetailClient listing={listing} similar={similar} />
    </>
  );
}
