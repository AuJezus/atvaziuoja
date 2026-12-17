import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

export default createIntlMiddleware(routing);

export const config = {
  // Skip API, Next internals, admin, the pro dashboard and its
  // customer document links, offer links and join links, metadata icon routes (no file extension),
  // and any path that already looks like a static file.
  matcher:
    "/((?!api|_next|_vercel|admin|paskyra|darbastalis|d/|p/|k/|apple-icon|.*\\..*).*)",
};
