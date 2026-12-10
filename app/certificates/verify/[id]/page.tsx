import type { Metadata } from "next";
import { BadgeCheck, ShieldX } from "lucide-react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Verify mentorship certificate",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function VerifyCertificatePage({
  params,
}: PageProps<"/certificates/verify/[id]">) {
  const id = z.uuid().safeParse((await params).id);
  const supabase = await createClient();
  const { data: certificate, error } = id.success
    ? await supabase
        .rpc("verify_mentorship_certificate", { code: id.data })
        .maybeSingle<{
          recipient_name: string | null;
          package: string | null;
          issued_at: string | null;
          valid: boolean;
        }>()
    : { data: null, error: null };
  if (error)
    throw new Error("Certificate verification is temporarily unavailable.");
  const Icon = certificate?.valid ? BadgeCheck : ShieldX;
  return (
    <main
      id="main-content"
      className="bg-off-white min-h-screen px-4 py-12 sm:py-20"
    >
      <div className="border-line mx-auto max-w-2xl space-y-5 rounded-2xl border bg-white p-6 shadow-sm sm:p-9">
        <p className="text-navy text-sm font-bold">
          Dune Consulting · HSE Mentorship Programme
        </p>
        <Icon
          className={certificate?.valid ? "text-green-700" : "text-muted"}
          size={36}
          aria-hidden="true"
        />
        <h1 className="text-navy text-3xl font-extrabold">
          {certificate?.valid
            ? "Certificate verified"
            : certificate
              ? "Certificate revoked"
              : "Certificate not found"}
        </h1>
        {certificate?.valid ? (
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-muted text-sm">Recipient</dt>
              <dd className="font-bold [overflow-wrap:anywhere]">
                {certificate.recipient_name}
              </dd>
            </div>
            <div>
              <dt className="text-muted text-sm">Plan</dt>
              <dd className="font-bold">{certificate.package}</dd>
            </div>
            <div>
              <dt className="text-muted text-sm">Issued</dt>
              <dd className="font-bold">
                {certificate.issued_at &&
                  new Intl.DateTimeFormat("en-GB", {
                    dateStyle: "long",
                    timeZone: "Africa/Lagos",
                  }).format(new Date(certificate.issued_at))}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-muted text-sm">Certificate ID</dt>
              <dd className="text-sm [overflow-wrap:anywhere]">{id.data}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-muted">
            Contact Dune Consulting if you need help verifying this certificate.
          </p>
        )}
      </div>
    </main>
  );
}
