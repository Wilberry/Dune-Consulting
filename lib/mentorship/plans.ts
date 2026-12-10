import { z } from "zod";

export const mentorshipPlans = ["Foundation", "Momentum", "Elevation"] as const;
export const mentorshipPlan = z.enum(mentorshipPlans);

export function upgradeOptions(current: string | null) {
  const plan = mentorshipPlan.safeParse(current);
  return mentorshipPlans.slice(
    plan.success ? mentorshipPlans.indexOf(plan.data) + 1 : 0,
  );
}
