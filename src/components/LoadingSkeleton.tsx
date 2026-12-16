/**
 * Placeholder with the size of what is coming, shown only while the first
 * load of a list or an exchange is on its way. Screen readers hear the label
 * once; the shapes are decoration.
 */
export function LoadingSkeleton({ kind, label }: { kind: 'list' | 'detail' | 'rows'; label: string }) {
  const rows = kind === 'rows' ? 3 : kind === 'list' ? 4 : 0;
  return (
    <div className={`paper-skeleton paper-skeleton--${kind}`} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div aria-hidden="true">
        {kind === 'detail' && (
          <>
            <span className="skeleton-block skeleton-hero" />
            <span className="skeleton-block skeleton-stage" />
            <span className="skeleton-block skeleton-sheet" />
          </>
        )}
        {kind === 'list' && <span className="skeleton-block skeleton-title" />}
        {Array.from({ length: rows }, (_, i) => (
          <span className={`skeleton-block ${kind === 'list' ? 'skeleton-card' : 'skeleton-row'}`} key={i} />
        ))}
      </div>
    </div>
  );
}
