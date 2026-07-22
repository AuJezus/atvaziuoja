export function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
    "http://localhost:3000"
  );
}

export function statusUrl(publicCode: string) {
  return `${getAppUrl()}/uzklausa/${publicCode}`;
}
