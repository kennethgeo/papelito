import type { Metadata } from 'next';
import Link from 'next/link';
import { RibbonLogo } from '@/components/RibbonLogo';
import { PaperIllustration } from '@/components/PaperIllustration';

export const metadata: Metadata = {
  title: 'Página no encontrada — Papelito',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="not-found-page">
      <article className="not-found-card" aria-labelledby="not-found-title">
        <Link href="/" className="not-found-brand" aria-label="Papelito, inicio">
          <RibbonLogo size="sm" />
        </Link>
        <PaperIllustration className="not-found-envelope" />
        <p className="not-found-stamp" aria-hidden="true">Sobre sin destino</p>
        <h1 id="not-found-title">No encontramos esta página</h1>
        <p>Puede que el enlace esté incompleto o que la página ya no exista.</p>
        <p className="not-found-invite">
          Si te llegó una invitación, revisá que el enlace esté completo o pedile a quien organiza que te lo vuelva a enviar.
        </p>
        <div className="not-found-actions">
          <Link className="paper-button" href="/">Volver al inicio</Link>
          <Link className="paper-text-button not-found-help" href="/ayuda">Ir a Ayuda</Link>
        </div>
      </article>
    </main>
  );
}
