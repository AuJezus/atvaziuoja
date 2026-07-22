export function getAppUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;

  // Auto-set by Vercel (no protocol). Good for preview + production
  // deployments when NEXT_PUBLIC_APP_URL is unset.
  const vercel = process.env.VERCEL_URL?.replace(/\/$/, "");
  if (vercel) return `https://${vercel}`;

  return "http://localhost:3000";
}

export function statusUrl(publicCode: string) {
  return `${getAppUrl()}/uzklausa/${publicCode}`;
}
