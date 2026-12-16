'use client';
/* eslint-disable @next/next/no-img-element -- Private images must bypass the public image optimizer. */
import { useId, useState } from 'react';
import { uploadWishPhotoAction, removeWishPhotoAction } from '@/lib/data/photo-actions';
import { callServerAction } from '@/lib/client-actions';
import { prepareWishPhoto } from '@/lib/images/prepare-photo';
import { useOptionalDemoData } from '@/context/DemoDataContext';
import { useOptionalRealData } from '@/context/RealDataContext';
export function WishPhoto({ wishId, hasPhoto = false, editable = false, demo = false }: { wishId: string; hasPhoto?: boolean; editable?: boolean; demo?: boolean }) {
  const id = useId(); const [override, setOverride] = useState<boolean | undefined>();
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [version, setVersion] = useState(0), [removing, setRemoving] = useState(false);
  // Whether there is a photo comes from the wish (the account's snapshot, or the demo's wish);
  // the demo keeps the image itself for the visit.
  const demoData = useOptionalDemoData();
  const real = useOptionalRealData();
  const image = demo ? demoData?.wishPhotos[wishId] ?? '' : '';
  // After reloading the demo the wish remembers its photo, but the image itself is gone.
  const visible = override ?? (hasPhoto && (!demo || !!image));
  async function upload(file?: File) {
    if (!file || busy) return; setError('');
    setBusy(true);
    try {
      const prepared = await prepareWishPhoto(file);
      if (demo) { demoData?.setWishPhoto(wishId, prepared.dataUrl()); }
      else { const form = new FormData(); form.set('wishId', wishId); form.set('photo', prepared.blob, 'foto.jpg'); const result = await callServerAction(() => uploadWishPhotoAction(form)); if (!result.success) throw new Error(result.error); real?.markWishPhoto(wishId, true); }
      setOverride(true); setVersion(Date.now());
    } catch (e) { setError(e instanceof Error && e.message ? e.message : 'No pudimos guardar la foto.'); }
    finally { setBusy(false); }
  }
  return <div className="wish-photo">
    {visible && <figure><img src={demo ? image : `/api/wishes/${wishId}/image?v=${version}`} alt="Referencia visual del regalo" loading="lazy" /></figure>}
    {editable && <><label className="photo-upload" htmlFor={id}><span aria-hidden="true">📷</span> {busy ? 'Preparando foto…' : visible ? 'Cambiar foto' : 'Agregar foto'}<input id={id} aria-label={visible ? 'Cambiar foto del regalo' : 'Agregar foto del regalo'} type="file" accept="image/*" disabled={busy} onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {visible && (!removing ? <button className="paper-text-button" onClick={() => setRemoving(true)}>Quitar foto</button> : <div className="confirmation-note"><p>¿Querés quitar esta foto del deseo?</p><button className="paper-outline-button" disabled={busy} onClick={async () => { setBusy(true); const result = demo ? { success: true } : await callServerAction(() => removeWishPhotoAction(wishId)); if (result.success) { if (demo) demoData?.setWishPhoto(wishId, null); else real?.markWishPhoto(wishId, false); setOverride(false); setRemoving(false); } else setError('No pudimos quitar la foto.'); setBusy(false); }}>Sí, quitar foto</button><button className="paper-text-button" onClick={() => setRemoving(false)}>Conservar foto</button></div>)}
    </>}{error && <p role="alert" className="workshop-error">{error}</p>}
  </div>;
}
