import type { Metadata } from 'next';
import type { ThemeKey } from '@/types';
import { THEME_CONFIG } from '@/lib/theme';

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

export const INVITATION_PAGE_TITLE = 'Invitación a un intercambio — Papelito';
export const INVITATION_PAGE_DESCRIPTION =
  'Te invitaron a un intercambio de amigo secreto en Papelito. Abrí el enlace para ver la invitación.';

/** Brand preview for link sharing. It carries no names, groups or tokens. */
export const SHARE_IMAGE = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'Papelito: un sobre de papel con un secreto adentro, para intercambios de amigo secreto.',
};

/** Static theme-specific invitation preview image without any group or personal details. */
export function themeShareImage(theme: ThemeKey) {
  const meta = THEME_CONFIG[theme] ?? THEME_CONFIG.general;
  return {
    url: `/og-theme-${meta.key}.png`,
    width: 1200,
    height: 630,
    alt: `Te invitaron a un intercambio de Papelito (${meta.label}).`,
  };
}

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

/**
 * Metadata for /unirse/[token]: chooses only the theme's generic preview artwork
 * and never exposes people, group name, dates, budget, or token.
 */
export function invitationPageMetadata(theme: ThemeKey): Metadata {
  const image = themeShareImage(theme);
  return {
    title: INVITATION_PAGE_TITLE,
    description: INVITATION_PAGE_DESCRIPTION,
    robots: { index: false, follow: false },
    openGraph: {
      type: 'website',
      locale: 'es_CR',
      siteName: SITE_NAME,
      title: INVITATION_PAGE_TITLE,
      description: INVITATION_PAGE_DESCRIPTION,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: INVITATION_PAGE_TITLE,
      description: INVITATION_PAGE_DESCRIPTION,
      images: [image.url],
    },
  };
}
