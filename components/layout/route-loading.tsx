import Image from "next/image";

export function RouteLoading({
  label = "Loading page",
  workspace = false,
}: {
  label?: string;
  workspace?: boolean;
}) {
  return (
    <div
      className={
        workspace
          ? "dune-route-loading mx-auto max-w-7xl"
          : "dune-route-loading mx-auto min-h-[65vh] max-w-7xl px-5 pt-32 pb-12 sm:px-8"
      }
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <div className="dune-loading-brand mx-auto mb-10 grid size-20 place-items-center rounded-3xl border border-white/60 bg-white">
        <Image
          src="/images/mainlogo.svg"
          width={56}
          height={48}
          alt=""
          className="h-auto w-14"
        />
      </div>
      <div
        className="dune-skeleton mb-4 h-4 w-32 max-w-full rounded-full"
        aria-hidden="true"
      />
      <div
        className="dune-skeleton mb-4 h-10 w-80 max-w-full rounded-xl"
        aria-hidden="true"
      />
      <div
        className="dune-skeleton mb-8 h-5 w-96 max-w-full rounded-lg"
        aria-hidden="true"
      />
      <div
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        aria-hidden="true"
      >
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="dune-skeleton h-36 rounded-2xl border border-white/80"
          />
        ))}
      </div>
    </div>
  );
}
