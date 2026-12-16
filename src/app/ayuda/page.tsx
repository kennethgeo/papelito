import { publicPageMetadata } from '@/lib/site';
import Link from 'next/link';
import { HelpCenter } from '@/components/HelpCenter';
export const metadata = publicPageMetadata({
  title: 'Ayuda — Papelito',
  description: 'Respuestas para organizar tu intercambio, sortear, compartir ideas de regalo y cuidar el secreto en Papelito.',
  path: '/ayuda',
});
export default function HelpPage() { return <main className="workshop-page compact-page"><Link href="/" className="paper-text-button">← Volver a Papelito</Link><h1>Siempre hay una mano cerca.</h1><HelpCenter /></main>; }
