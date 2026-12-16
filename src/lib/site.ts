import type { Metadata } from 'next';

/**
 * The canonical address of Papelito (the one the deploy publishes as
 * NEXT_PUBLIC_APP_URL). It is fixed on purpose: previews, tests and the
 * Workers address all point search engines and link previews here, and the
 * value cannot differ between the server render and the browser.
 */
export const SITE_URL = 'https://papelitocr.pages.dev';
export const SITE_NAME = 'Papelito';
export const SITE_TITLE = 'Papelito — Un pequeño gran secreto';
export const SITE_DESCRIPTION =
  'Organizá intercambios de amigo secreto con discreción: invitaciones, sorteo, ideas de regalo y un tema para cada celebración.';

/** Brand preview for link sharing. It carries no names, groups or tokens. */
export const SHARE_IMAGE = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'Papelito: un sobre de papel con un secreto adentro, para intercambios de amigo secreto.',
};

/**
 * The only pages offered to search engines: public, without an account and
 * without anyone's data. Everything else is private or a step of a flow.
 */
export const INDEXED_PAGES = ['/', '/ayuda', '/privacidad', '/terminos', '/almacenamiento'] as const;

/** Paths crawlers are asked to skip: invitations, personal links, sign-in steps and the API. */
export const PRIVATE_PATHS = ['/api/', '/auth/', '/unirse/', '/papelito', '/demo'] as const;

/**
 * Metadata for an indexed page: canonical address and a complete share
 * preview. Next merges `openGraph` shallowly, so each page sends all of it.
 */
export function publicPageMetadata({ title, description, path }: { title: string; description: string; path: (typeof INDEXED_PAGES)[number] }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', locale: 'es_CR', siteName: SITE_NAME, title, description, url: path, images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [SHARE_IMAGE.url] },
  };
}

/**
 * Metadata for a page reached by a private link (invitation, personal link):
 * the same words for every link, kept out of search results.
 */
export function privatePageMetadata({ title, description }: { title: string; description: string }): Metadata {
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: 'website', locale: 'es_CR', siteName: SITE_NAME, title, description, images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [SHARE_IMAGE.url] },
  };
}
