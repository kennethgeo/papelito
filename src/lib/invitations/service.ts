import 'server-only';
import { getInvitationPreview, acceptInvitationAtomic } from '@/lib/repositories/exchanges';
import { getServerSession } from '@/lib/auth/server';
import { publicErrorMessage } from '@/lib/data/errors';

export async function getInvitationPreviewService(token: string) {
  return await getInvitationPreview(token);
}

export async function acceptInvitationService(token: string) {
  const session = await getServerSession();
  if (!session || !session.user) {
    return { success: false, error: 'Iniciá sesión para unirte.' };
  }
  try {
    const res = await acceptInvitationAtomic(token, session.user.id);
    return { success: true, data: res };
  } catch (err: unknown) {
    return { success: false, error: publicErrorMessage(err, 'No pudimos completar tu ingreso al intercambio.') };
  }
}
