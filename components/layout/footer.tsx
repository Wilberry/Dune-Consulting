"use client";

import Link from "next/link";
import { Instagram, Linkedin, Mail, MapPin, Phone } from "lucide-react";
import { NewsletterSignupForm } from "@/components/forms/newsletter-signup-form";
import { Container } from "@/components/ui/container";
import { serviceNavigation } from "@/data/navigation";
import { company } from "@/data/company";
import type { CompanyContactDetails } from "@/lib/company-contact";
import { Brand } from "./brand";

export function Footer({
  contactDetails,
}: {
  contactDetails: CompanyContactDetails;
}) {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-deep-navy text-white">
      <Container className="grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-[1.4fr_0.7fr_1fr_1.2fr] lg:py-14">
        {/* Brand Column */}
        <div>
          <Brand
            inverse
            variant="footer"
            logoClassName="h-12 w-auto sm:h-14"
            textClassName="text-base sm:text-lg"
          />
          <p className="mt-4 max-w-xs text-sm leading-7 text-white/65">
            Practical HSE training, consulting and personnel to help
            organisations manage risk and deliver safer operations.
          </p>
          <div className="mt-6 flex gap-3">
            <a
              href={company.linkedinUrl}
              aria-label={`${company.name} on LinkedIn`}
              className="hover:border-amber hover:text-amber rounded border border-white/20 p-2 transition"
            >
              <Linkedin size={18} />
            </a>
            <a
              href={company.instagramUrl}
              aria-label={`${company.name} on Instagram`}
              className="hover:border-amber hover:text-amber rounded border border-white/20 p-2 transition"
            >
              <Instagram size={18} />
            </a>
          </div>
        </div>

        {/* Company Column */}
        <div>
          <h3 className="text-amber text-xs font-bold tracking-wider uppercase">
            Company
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-white/70">
            {[
              ["About", "/about"],
              ["Portfolio", "/portfolio"],
              ["Insights", "/insights"],
              ["Contact", "/contact"],
            ].map(([label, href]) => (
              <li key={href}>
                <Link
                  prefetch={false}
                  className="transition hover:text-white"
                  href={href}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Services Column */}
        <div>
          <h3 className="text-amber text-xs font-bold tracking-wider uppercase">
            Services
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-white/70">
            {serviceNavigation.map((item) => (
              <li key={item.href}>
                <Link
                  prefetch={false}
                  className="transition hover:text-white"
                  href={item.href}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                prefetch={false}
                href="/mentorship"
                className="transition hover:text-white"
              >
                HSE Mentorship
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact + Newsletter Column */}
        <div>
          {/* Contact Section */}
          <div className="mb-8">
            <h3 className="text-amber text-xs font-bold tracking-wider uppercase">
              Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/70">
              <li className="flex items-start gap-3">
                <MapPin className="text-amber mt-0.5 shrink-0" size={16} />
                <span>{company.location}</span>
              </li>
              <li>
                <a
                  className="flex items-start gap-3 transition hover:text-white"
                  href={`tel:${contactDetails.telephoneHref}`}
                >
                  <Phone className="text-amber mt-0.5 shrink-0" size={16} />
                  <span>{contactDetails.telephone}</span>
                </a>
              </li>
              <li>
                <a
                  className="flex items-start gap-3 transition hover:text-white"
                  href={`mailto:${contactDetails.email}`}
                >
                  <Mail className="text-amber mt-0.5 shrink-0" size={16} />
                  <span>{contactDetails.email}</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Newsletter Section */}
          <div>
            <h3 className="text-amber text-xs font-bold tracking-wider uppercase">
              Newsletter
            </h3>
            <p className="mt-2 text-xs text-white/60">
              Practical HSE insights delivered.
            </p>
            <NewsletterSignupForm />
          </div>
        </div>
      </Container>

      {/* Copyright Bar */}
      <div className="border-t border-white/10">
        <Container className="flex flex-col gap-3 py-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {company.name}. All rights reserved.
          </p>
          <div className="flex gap-5">
            <Link
              prefetch={false}
              href="/privacy"
              className="transition hover:text-white/70"
            >
              Privacy Policy
            </Link>
            <Link
              prefetch={false}
              href="/terms"
              className="transition hover:text-white/70"
            >
              Terms
            </Link>
          </div>
        </Container>
      </div>
    </footer>
  );
}
