/**
 * Photo changes the server already confirmed, kept over the account snapshot.
 *
 * A wish's `hasPhoto` comes from the snapshot, which may have been read
 * before a photo was uploaded (adding a wish reads the snapshot when it
 * shares, then uploads the photo). Each confirmed change is remembered with
 * its time: a snapshot read that started earlier cannot undo it, and the
 * first read that started afterwards is the truth again and clears it, so a
 * photo removed elsewhere later still disappears.
 */
export type PhotoOverrides = Map<string, { hasPhoto: boolean; at: number }>;

export function confirmPhoto(overrides: PhotoOverrides, wishId: string, hasPhoto: boolean, at: number) {
  overrides.set(wishId, { hasPhoto, at });
}

export function withConfirmedPhotos<T extends { id: string; hasPhoto?: boolean }>(
  wishes: T[],
  overrides: PhotoOverrides,
  readStartedAt: number,
): T[] {
  for (const [wishId, change] of overrides) if (readStartedAt > change.at) overrides.delete(wishId);
  if (!overrides.size) return wishes;
  return wishes.map((wish) => {
    const change = overrides.get(wish.id);
    return change && wish.hasPhoto !== change.hasPhoto ? { ...wish, hasPhoto: change.hasPhoto } : wish;
  });
}
