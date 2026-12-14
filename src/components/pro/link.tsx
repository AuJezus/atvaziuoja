import NextLink from "next/link";
import { LinkProgress } from "@/components/pro/pending";

/**
 * next/link plus instant feedback: the dashboard and the admin use this one
 * so every press shows progress, also when only the query string changes
 * and no loading screen appears.
 */
export function ProLink({
  children,
  ...props
}: React.ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...props}>
      {children}
      <LinkProgress />
    </NextLink>
  );
}
