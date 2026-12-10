import type { Metadata } from "next";
import Link from "next/link";
import { Award, Download } from "lucide-react";
import { MemberWorkspace } from "@/components/mentee/member-workspace";
import {
  getMenteeDashboardData,
  isActiveMentee,
} from "@/lib/mentorship/dashboard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "My mentorship certificates",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  const dashboard = await getMenteeDashboardData();
  const { enrolment } = dashboard;
  const supabase = await createClient();
  const { data: certificate, error } =
    enrolment?.status === "completed"
      ? await supabase
          .from("mentorship_certificates")
          .select("id,recipient_name,package,issued_at")
          .eq("enrolment_id", enrolment.id)
          .is("revoked_at", null)
          .maybeSingle()
      : { data: null, error: null };
  if (error) throw new Error("Certificate could not be loaded.");

  return (
    <MemberWorkspace
      current="/dashboard/certificates"
      active={isActiveMentee(dashboard)}
    >
      <h1 className="text-navy text-3xl font-extrabold">Certificates</h1>
      <section
        className="border-line max-w-2xl space-y-4 rounded-2xl border bg-white p-5 sm:p-7"
        aria-labelledby="completion-certificate"
      >
        <Award size={28} className="text-amber-text" aria-hidden="true" />
        <h2 className="text-navy text-xl font-bold" id="completion-certificate">
          Programme completion certificate
        </h2>
        {certificate ? (
          <>
            <p>
              {certificate.recipient_name} · {certificate.package}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <a
                className="bg-navy inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white"
                href={`/dashboard/certificates/${certificate.id}/download`}
              >
                <Download size={17} aria-hidden="true" /> Download PDF
              </a>
              <Link
                href={`/certificates/verify/${certificate.id}`}
                className="text-navy text-sm font-semibold underline"
              >
                Open verification page
              </Link>
            </div>
          </>
        ) : (
          <p className="text-muted text-sm">
            Your certificate will appear here once you complete the programme
            and an administrator issues it.
          </p>
        )}
      </section>
    </MemberWorkspace>
  );
}
