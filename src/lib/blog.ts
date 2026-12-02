/**
 * Determines whether a blog post should be published during build.
 * A post is published only when:
 * 1. frontmatter.draft is not true, AND
 * 2. frontmatter.date (YYYY-MM-DD) is on or before today's date in Asia/Jakarta (WIB).
 */
export function isPublishedPost(frontmatter: {
  draft?: boolean;
  date: Date;
}): boolean {
  if (frontmatter.draft === true) {
    return false;
  }

  const todayWib = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const postDateIso = new Date(frontmatter.date).toISOString().slice(0, 10);
  return postDateIso <= todayWib;
}
