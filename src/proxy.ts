import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

export default createIntlMiddleware(routing);

export const config = {
  // Skip API, Next internals, admin, and static files
  matcher: "/((?!api|_next|_vercel|admin|.*\\..*).*)",
};
