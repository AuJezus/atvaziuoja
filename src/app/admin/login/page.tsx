import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { Logo } from "@/components/brand/logo";
import { AdminLoginForm } from "@/components/admin/login-form";

export const metadata = {
  title: "Admin prisijungimas | Atvažiuoja",
};

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) redirect("/admin");

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6">
        <Logo className="mb-6" />
        <h1 className="font-heading text-xl font-semibold">Admin</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          Įveskite slaptažodį, kad matytumėte užklausas.
        </p>
        <AdminLoginForm />
      </div>
    </div>
  );
}
