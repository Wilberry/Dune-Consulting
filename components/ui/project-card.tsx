import { MapPin } from "lucide-react";
import type { Project } from "@/data/portfolio";
import { ImagePlaceholder } from "./image-placeholder";
export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="dune-panel group border-line hover:border-amber flex h-full flex-col overflow-hidden rounded-2xl border bg-white text-center transition-[transform,box-shadow,border-color] duration-300 sm:text-left">
      <div className="bg-off-white h-[220px] w-full overflow-hidden sm:h-[240px] lg:h-[280px]">
        <ImagePlaceholder
          src={project.image}
          alt={project.imageAlt ?? `${project.title} event artwork`}
          className="h-full min-h-0 transition-transform duration-700 group-hover:scale-105"
          fit="cover"
        />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-amber-text text-xs font-bold tracking-wider uppercase">
          {project.category}
        </p>
        <h3 className="text-navy mt-2 text-xl font-extrabold">
          {project.title}
        </h3>
        <p className="text-muted mt-3 flex items-center justify-center gap-2 text-sm sm:justify-start">
          <MapPin size={15} aria-hidden="true" />
          {project.location}
        </p>
      </div>
    </article>
  );
}
