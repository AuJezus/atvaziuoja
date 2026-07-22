import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { categories, getCategory } from "@/config/catalog";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageEnter } from "@/components/layout/page-enter";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { absoluteUrl, createPageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ category: string }>;
};

const serviceNames: Record<string, string> = {
  santechnikas: "Santechnikas Vilniuje",
  elektrikas: "Elektrikas Vilniuje",
  baldininkas: "Baldininkas Vilniuje",
  dazytojas: "Dažytojas Vilniuje",
  meistras: "Namų meistras Vilniuje",
  valymas: "Valymo paslaugos Vilniuje",
  sodas: "Sodo darbai Vilniuje",
};

export function generateStaticParams() {
  return categories
    .filter((category) => category.id !== "nezinau")
    .map((category) => ({ category: category.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: categoryId } = await params;
  const category = getCategory(categoryId);
  const title = serviceNames[categoryId];

  if (!category || !title || category.id === "nezinau") {
    return createPageMetadata({
      title: "Paslauga nerasta",
      description: "Tokia paslauga nerasta.",
      path: `/paslaugos/${categoryId}`,
      noIndex: true,
    });
  }

  return createPageMetadata({
    title,
    description: `${title}: ${category.description.toLowerCase()}. Pateikite užklausą internetu – surasime tinkamą specialistą ir pranešime, kada atvyks.`,
    path: `/paslaugos/${category.id}`,
  });
}

export default async function ServicePage({ params }: Props) {
  const { category: categoryId } = await params;
  const category = getCategory(categoryId);
  const title = serviceNames[categoryId];

  if (!category || !title || category.id === "nezinau") notFound();

  const path = `/paslaugos/${category.id}`;
  const description = `${title}: ${category.description.toLowerCase()}. Pateikite užklausą internetu – surasime tinkamą specialistą ir pranešime, kada atvyks.`;

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: title,
      description,
      url: absoluteUrl(path),
      areaServed: {
        "@type": "City",
        name: "Vilnius",
      },
      provider: {
        "@type": "Organization",
        "@id": absoluteUrl("/#organization"),
        name: "Atvažiuoja.lt",
        url: absoluteUrl("/"),
      },
      serviceType: category.problems
        .filter((problem) => problem.id !== "nezinau")
        .map((problem) => problem.label),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Pradžia",
          item: absoluteUrl("/"),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: title,
          item: absoluteUrl(path),
        },
      ],
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <nav aria-label="Kelias" className="text-sm text-[var(--ink-muted)]">
            <Link href="/" className="hover:text-[var(--ink)]">
              Pradžia
            </Link>
            <span aria-hidden className="mx-2">
              /
            </span>
            <span>{title}</span>
          </nav>

          <h1 className="mt-6 font-heading text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)]">
            Aprašykite problemą ir pageidaujamą laiką. Surasime tinkamą{" "}
            {category.label.toLowerCase()} Vilniuje ir pranešime, kas bei kada
            atvyks.
          </p>

          <section className="mt-10">
            <h2 className="font-heading text-2xl font-semibold text-[var(--ink)]">
              Kuo galime padėti?
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {category.problems
                .filter((problem) => problem.id !== "nezinau")
                .map((problem) => (
                  <li
                    key={problem.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-[var(--ink)]"
                  >
                    {problem.label}
                  </li>
                ))}
            </ul>
          </section>

          <section className="mt-10 rounded-3xl bg-[var(--pine-soft)] p-6 sm:p-8">
            <h2 className="font-heading text-2xl font-semibold text-[var(--ink)]">
              Reikia pagalbos?
            </h2>
            <p className="mt-2 text-[var(--ink-muted)]">
              Užklausa užtruks vos kelias minutes. Jei nežinote tikslios
              problemos, galėsite ją tiesiog aprašyti.
            </p>
            <Button asChild className="mt-6 rounded-full px-6">
              <Link href={`/uzklausa?category=${category.id}`}>
                Kviesti meistrą
              </Link>
            </Button>
          </section>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
