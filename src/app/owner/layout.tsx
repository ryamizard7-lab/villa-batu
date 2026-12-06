import { DashShell } from "@/components/dash-shell";
import { requireUser } from "@/lib/auth";

export const metadata = { robots: { index: false } };

export default async function OwnerLayout({ children }: LayoutProps<"/owner">) {
  const { profile } = await requireUser("/owner");
  const nav = [{ href: "/owner", label: "Ringkasan" }];
  if (profile.role === "admin") nav.push({ href: "/admin", label: "Panel admin" });
  return (
    <DashShell nav={nav} title="Dashboard owner" userLabel={profile.full_name ?? profile.email ?? ""}>
      {children}
    </DashShell>
  );
}
