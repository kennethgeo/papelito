import type { MetadataRoute } from 'next';
import { INDEXED_PAGES, SITE_URL } from '@/lib/site';

// Only the public pages chosen for search engines: never invitations,
// personal links, exchanges or anything that depends on an account.
export default function sitemap(): MetadataRoute.Sitemap {
  return INDEXED_PAGES.map((path) => ({ url: `${SITE_URL}${path}` }));
}
