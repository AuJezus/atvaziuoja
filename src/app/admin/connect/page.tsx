import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { adminApiToken } from "@/lib/admin-service";
import { adminTools } from "@/lib/admin-mcp";
import { getAppUrl } from "@/lib/app-url";
import { AdminHeader, AdminShell } from "@/components/admin/admin-nav";
import { CopyField } from "@/components/admin/copy-field";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Connect Claude",
};

const SECTION = "pro-card md:p-5";
const H2 = "font-heading text-lg font-bold";

export default async function AdminConnectPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const token = adminApiToken();
  const url = token ? `${getAppUrl()}/api/mcp/${token}` : null;

  return (
    <AdminShell active="connect">
      <AdminHeader
        title="Connect Claude"
        subtitle="Lets Claude read and manage this admin without you logging in."
      />
      <div className="pro-rise space-y-4">
        <section className={SECTION}>
          <h2 className={H2}>1. Copy this address</h2>
          {url ? (
            <div className="mt-3">
              <CopyField value={url} label="Claude connector address" />
            </div>
          ) : (
            <p className="mt-2 text-sm font-semibold text-[var(--pro-danger)]">
              ADMIN_PASSWORD is not set, so there is no address yet.
            </p>
          )}
          <p className="mt-3 text-sm text-[var(--ink-muted)]">
            Treat it like a password: anyone who has it can manage requests.
            Changing the admin password replaces it.
          </p>
        </section>

        <section className={SECTION}>
          <h2 className={H2}>2. Add it in Claude</h2>
          <ol className="adm-dl mt-3 list-decimal space-y-1 pl-5 text-sm">
            <li>
              Open{" "}
              <a
                className="underline"
                href="https://claude.ai/customize/connectors"
                target="_blank"
                rel="noreferrer"
              >
                claude.ai/customize/connectors
              </a>{" "}
              and choose to add a custom connector.
            </li>
            <li>
              Name it “Atvaziuoja admin” and paste the address as the URL.
            </li>
            <li>Save. New Claude conversations can then use it.</li>
          </ol>
        </section>

        <section className={SECTION}>
          <h2 className={H2}>What Claude can do with it</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {adminTools.map((tool) => (
              <li key={tool.name}>
                <span className="font-mono font-bold text-[var(--pro-violet)]">
                  {tool.name}
                </span>
                <span className="text-[var(--ink-muted)]">
                  {" "}
                  {tool.description.split(". ")[0].replace(/\.$/, "")}.
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminShell>
  );
}
