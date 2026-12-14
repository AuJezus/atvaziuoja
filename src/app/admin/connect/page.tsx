import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { adminApiToken } from "@/lib/admin-service";
import { adminTools } from "@/lib/admin-mcp";
import { getAppUrl } from "@/lib/app-url";
import { AdminNav } from "@/components/admin/admin-nav";
import { CopyField } from "@/components/admin/copy-field";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Connect Claude",
};

const SECTION =
  "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5";

export default async function AdminConnectPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const token = adminApiToken();
  const url = token ? `${getAppUrl()}/api/mcp/${token}` : null;

  return (
    <>
      <AdminNav active="connect" />
      <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
        <h1 className="font-heading text-2xl font-semibold">Connect Claude</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          Lets Claude read and manage this admin without you logging in.
        </p>

        <div className="mt-5 space-y-6">
          <section className={SECTION}>
            <h2 className="font-medium">1. Copy this address</h2>
            {url ? (
              <div className="mt-3">
                <CopyField value={url} label="Claude connector address" />
              </div>
            ) : (
              <p className="mt-2 text-sm text-red-800">
                ADMIN_PASSWORD is not set, so there is no address yet.
              </p>
            )}
            <p className="mt-3 text-sm text-[var(--ink-muted)]">
              Treat it like a password: anyone who has it can manage requests.
              Changing the admin password replaces it.
            </p>
          </section>

          <section className={SECTION}>
            <h2 className="font-medium">2. Add it in Claude</h2>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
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
            <h2 className="font-medium">What Claude can do with it</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {adminTools.map((tool) => (
                <li key={tool.name}>
                  <span className="font-mono font-medium">{tool.name}</span>
                  <span className="text-[var(--ink-muted)]">
                    {" "}
                    {tool.description.split(". ")[0].replace(/\.$/, "")}.
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}
