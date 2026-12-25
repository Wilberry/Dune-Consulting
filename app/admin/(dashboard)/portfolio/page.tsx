import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { projects } from "@/data/portfolio";
import {
  emptyPortfolioMedia,
  portfolioMediaSchema,
} from "@/lib/portfolio/media";
import { PortfolioMediaEditor } from "@/components/admin/portfolio-media-editor";

export default async function PortfolioAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  await requireAdminUser();
  const { project: slug } = await searchParams;
  const project = slug
    ? projects.find((item) => item.slug === slug)
    : projects[0];
  if (!project) notFound();

  const { data, error } = await createAdminClient()
    .from("portfolio_media")
    .select("revision,draft,published_at")
    .eq("slug", project.slug)
    .maybeSingle();
  const parsed = portfolioMediaSchema.safeParse(
    data?.draft ?? emptyPortfolioMedia,
  );
  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-6">
      <h1 className="text-navy text-3xl font-bold">Portfolio images</h1>
      <nav aria-label="Projects" className="flex min-w-0 flex-wrap gap-2.5">
        {projects.map((item) => (
          <Link
            key={item.slug}
            href={`?project=${item.slug}`}
            aria-current={item.slug === project.slug ? "page" : undefined}
            className="aria-[current=page]:border-amber aria-[current=page]:bg-amber/10 border-line max-w-full rounded-xl border bg-white px-3 py-2 text-sm font-semibold break-words"
          >
            {item.title}
          </Link>
        ))}
      </nav>
      <h2 className="text-xl font-semibold">{project.title}</h2>
      {error || !parsed.success ? (
        <p role="alert">
          Portfolio media is unavailable. Confirm that the media migration has
          been applied and reload.
        </p>
      ) : (
        <PortfolioMediaEditor
          key={project.slug}
          slug={project.slug}
          initial={parsed.data}
          revision={data?.revision ?? 0}
          published={Boolean(data?.published_at)}
        />
      )}
    </div>
  );
}
