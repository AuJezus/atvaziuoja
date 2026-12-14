import { ProLink as Link } from "@/components/pro/link";

export function AdminHeader({
  title,
  subtitle,
  action,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 pb-4">
      <div className="min-w-0">
        <h1 className="font-heading text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[var(--pro-muted)] md:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </header>
  );
}

export function AdminBackLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="pro-link -ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-[var(--pro-muted)] hover:text-[var(--pro-text)]"
    >
      ← {label}
    </Link>
  );
}
