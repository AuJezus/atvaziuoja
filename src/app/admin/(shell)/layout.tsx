import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export default async function AdminShellLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The frame shows counts, so it is as private as the pages inside it.
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  return <AdminShell>{children}</AdminShell>;
}
