import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { Logo } from "@/components/brand/logo";
import { AdminLoginForm } from "@/components/admin/login-form";

export const metadata = {
  title: "Login",
};

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) redirect("/admin");

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <div className="pro-card w-full max-w-sm p-6">
        <Logo onDark className="mb-6" />
        <h1 className="font-heading text-2xl font-bold">Admin</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          Enter the password to view requests.
        </p>
        <AdminLoginForm />
      </div>
    </div>
  );
}
