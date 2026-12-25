import { RouteLoading } from "@/components/layout/route-loading";

export default function DashboardLoading() {
  return (
    <main id="main-content" className="dune-auth-shell min-h-screen">
      <RouteLoading label="Loading member account" />
    </main>
  );
}
