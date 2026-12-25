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
    <footer className="dune-footer relative isolate overflow-hidden text-white">
      <Container className="relative grid gap-x-8 gap-y-10 py-14 md:grid-cols-2 xl:grid-cols-[1.3fr_0.7fr_1fr_1.2fr] xl:py-20">
        {/* Brand Column */}
        <div>
          <Brand
            inverse
            animateMark
            variant="footer"
            logoClassName="h-16 w-auto sm:h-20"
            textClassName="text-lg sm:text-xl"
          />
          <p className="mt-4 max-w-xs text-sm leading-7 text-white/75">
            Practical HSE training, consulting and personnel to help
            organisations manage risk and deliver safer operations.
          </p>
          <div className="mt-6 flex gap-3">
            <a
              href={company.linkedinUrl}
              aria-label={`${company.name} on LinkedIn`}
              className="hover:border-amber hover:text-amber rounded-xl border border-white/20 bg-white/5 p-3 transition"
            >
              <Linkedin size={18} />
            </a>
            <a
              href={company.instagramUrl}
              aria-label={`${company.name} on Instagram`}
              className="hover:border-amber hover:text-amber rounded-xl border border-white/20 bg-white/5 p-3 transition"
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
                  <span className="min-w-0 break-all">
                    {contactDetails.email}
                  </span>
                </a>
              </li>
            </ul>
          </div>

          {/* Newsletter Section */}
          <div>
            <h3 className="text-amber text-xs font-bold tracking-wider uppercase">
              Newsletter
            </h3>
            <p className="mt-2 text-xs text-white/75">
              Practical HSE insights delivered.
            </p>
            <NewsletterSignupForm />
          </div>
        </div>
      </Container>

      {/* Copyright Bar */}
      <div className="relative border-t border-white/15 bg-black/10">
        <Container className="dune-footer-legal flex flex-col gap-3 pt-5 pb-24 text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between sm:pb-5">
          <p>
            © {year} {company.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-3">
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
