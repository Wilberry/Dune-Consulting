/** Do not redirect auth codes to arbitrary or scheme-relative URLs. */
export function callbackDestination(
  next: string | null,
): "/dashboard" | "/dashboard/update-password" | "/admin/update-password" {
  return next === "/dashboard" || next === "/dashboard/update-password"
    ? next
    : "/admin/update-password";
}
