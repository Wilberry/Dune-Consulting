import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
export function CTASection() {
  return (
    <section className="dune-cta relative isolate overflow-hidden py-16 sm:py-20">
      <div className="dune-cta-glow absolute inset-0" aria-hidden="true" />
      <Container className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div>
          <h2 className="section-title max-w-2xl text-white">
            Planning an Event, Training or HSE Project?
          </h2>
          <p className="mt-4 max-w-2xl text-white/70">
            Speak with our team about the safety support, personnel or training
            your organisation requires.
          </p>
        </div>
        <Button href="/contact#consultation">Request a Consultation</Button>
      </Container>
    </section>
  );
}
