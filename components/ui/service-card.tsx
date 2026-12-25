import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Service } from "@/data/services";
export function ServiceCard({ service }: { service: Service }) {
  const Icon = service.icon;
  return (
    <article className="dune-panel group border-line hover:border-amber hover:shadow-navy/8 flex min-h-72 flex-col items-center rounded-2xl border bg-white p-7 text-center transition-[transform,box-shadow,border-color] duration-300 sm:items-start sm:text-left">
      <div className="dune-soft-icon mb-6 flex size-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105">
        <Icon aria-hidden="true" />
      </div>
      <h3 className="text-navy text-xl font-extrabold">{service.title}</h3>
      <p className="text-muted mt-3 flex-1 text-sm leading-6">
        {service.description}
      </p>
      <Link
        className="text-navy group-hover:text-amber-text mt-6 inline-flex items-center gap-2 text-sm font-bold transition-colors"
        href={service.href}
      >
        Explore service
        <ArrowRight
          className="transition-transform duration-300 group-hover:translate-x-1"
          size={16}
          aria-hidden="true"
        />
      </Link>
    </article>
  );
}
