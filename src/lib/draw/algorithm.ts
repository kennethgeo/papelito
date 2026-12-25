import crypto from 'node:crypto';

export interface ExclusionRule {
  giverId: string;
  excludedReceiverId: string;
}

export interface DrawPair {
  giverId: string;
  receiverId: string;
}

export type DrawResult =
  | { success: true; pairs: DrawPair[] }
  | { success: false; reason: string; participantId?: string; code?: 'NO_RECEIVER' | 'NO_GIVER' | 'IMPOSSIBLE' | 'NO_SINGLE_CIRCLE' };

/**
 * Maximum supported participants per exchange to guarantee deterministic
 * polynomial execution bounds and prevent CPU starvation.
 */
export const MAX_DRAW_PARTICIPANTS = 500;

/**
 * Cryptographic random shuffle (Fisher-Yates) using crypto.randomInt
 */
export function secureShuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Finds maximum bipartite matching using Kuhn's augmenting paths algorithm (DFS).
 * Time complexity: O(V * E) in the worst case (polynomial), running in <2ms for N <= 500.
 *
 * @param n Number of vertices on each side
 * @param adj Adjacency list: adj[u] contains candidate receivers for giver u
 * @returns Array where result[u] = v (giver u -> receiver v), or null if matching size < n
 */
export function findBipartiteMatching(
  n: number,
  adj: number[][]
): number[] | null {
  // matchTo[v] = giver u currently matched to receiver v, or -1 if unmatched
  const matchTo = new Array<number>(n).fill(-1);
  const visited = new Array<boolean>(n).fill(false);

  // DFS to search for an augmenting path
  function dfs(u: number): boolean {
    for (const v of adj[u]) {
      if (visited[v]) continue;
      visited[v] = true;

      // If receiver v is free, or the giver currently matched to v can find an alternative path:
      if (matchTo[v] < 0 || dfs(matchTo[v])) {
        matchTo[v] = u;
        return true;
      }
    }
    return false;
  }

  let matchedCount = 0;
  for (let u = 0; u < n; u++) {
    visited.fill(false);
    if (dfs(u)) {
      matchedCount++;
    }
  }

  // Hall's Marriage Condition check:
  // A complete assignment requires matching all n givers to n receivers.
  // If matchedCount < n, Hall's condition is violated: there exists some subset S of givers
  // where the set of allowable receivers |N(S)| < |S|.
  if (matchedCount < n) {
    return null;
  }

  // Construct giver -> receiver mapping
  const giverToReceiver = new Array<number>(n).fill(-1);
  for (let v = 0; v < n; v++) {
    const u = matchTo[v];
    if (u >= 0) {
      giverToReceiver[u] = v;
    }
  }

  return giverToReceiver;
}

/** True when following «gives to» from anyone visits the whole group before coming back. */
export function formsSingleCircle(pairs: DrawPair[]): boolean {
  const receiverOf = new Map(pairs.map((pair) => [pair.giverId, pair.receiverId]));
  if (pairs.length === 0 || receiverOf.size !== pairs.length) return false;
  const start = pairs[0].giverId;
  const visited = new Set<string>();
  let current: string | undefined = start;
  while (current !== undefined && !visited.has(current)) {
    visited.add(current);
    current = receiverOf.get(current);
  }
  return current === start && visited.size === pairs.length;
}

/** Up to this size every circle can be counted, so an impossible draw is proven, not guessed. */
const EXACT_CIRCLE_LIMIT = 16;
const SHUFFLE_ATTEMPTS = 300;
const SEARCH_NODE_LIMIT = 200;

type Allowed = (giver: number, receiver: number) => boolean;

/** The whole group in random order; each person gives to the next. Null if a restriction gets in the way. */
function shuffledCircle(n: number, allowed: Allowed): number[] | null {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < n; i++) {
    const j = crypto.randomInt(i, n);
    [order[i], order[j]] = [order[j], order[i]];
    if (i > 0 && !allowed(order[i - 1], order[i])) return null;
  }
  return allowed(order[n - 1], order[0]) ? order : null;
}

/**
 * Counts, for every set of people already in the circle and the last one added,
 * how many ways are left to close it, and draws one of them with equal chance.
 * Null means that no circle exists.
 */
function countedCircle(n: number, allowed: Allowed): number[] | null {
  const others = n - 1; // Person 0 starts the circle; bit i stands for person i + 1.
  const full = (1 << others) - 1;
  const ways = new Float64Array((full + 1) * others);
  const waysToGoOn = (used: number, last: number, next: number) =>
    used & (1 << next) || !allowed(last, next + 1) ? 0 : ways[(used | (1 << next)) * others + next];

  for (let used = full; used > 0; used--) {
    for (let last = 0; last < others; last++) {
      if (!(used & (1 << last))) continue;
      let total = 0;
      if (used === full) total = allowed(last + 1, 0) ? 1 : 0;
      else for (let next = 0; next < others; next++) total += waysToGoOn(used, last + 1, next);
      ways[used * others + last] = total;
    }
  }

  const order = [0];
  let used = 0;
  while (order.length < n) {
    const last = order[order.length - 1];
    const options = Array.from({ length: others }, (_, next) => waysToGoOn(used, last, next));
    const total = options.reduce((sum, count) => sum + count, 0);
    if (total === 0) return null;
    let pick = crypto.randomInt(0, total);
    const next = options.findIndex((count) => (pick -= count) < 0);
    used |= 1 << next;
    order.push(next + 1);
  }
  return order;
}

/** Splits an assignment (receiver of each giver) into its closed circles. */
function circlesOf(receiverOf: number[]): number[][] {
  const seen = new Array<boolean>(receiverOf.length).fill(false);
  const circles: number[][] = [];
  for (let start = 0; start < receiverOf.length; start++) {
    if (seen[start]) continue;
    const circle: number[] = [];
    for (let current = start; !seen[current]; current = receiverOf[current]) {
      seen[current] = true;
      circle.push(current);
    }
    circles.push(circle);
  }
  return circles;
}

/** Joins separate circles by swapping the receivers of two givers, while the restrictions allow it. */
function joinCircles(receiverOf: number[], allowed: Allowed): number[][] {
  const joined = [...receiverOf];
  let circles = circlesOf(joined);
  const joinOnce = () => {
    const [first, ...rest] = circles;
    for (const a of first) {
      for (const b of rest.flat()) {
        if (allowed(a, joined[b]) && allowed(b, joined[a])) {
          [joined[a], joined[b]] = [joined[b], joined[a]];
          return true;
        }
      }
    }
    return false;
  };
  while (circles.length > 1 && joinOnce()) circles = circlesOf(joined);
  return circles;
}

/**
 * For large groups with many restrictions: takes a complete assignment, joins
 * its circles and, if some stay apart, forbids one step of the smallest and
 * tries again. Bounded, so a hopeless group never holds the server.
 */
function searchedCircle(n: number, allowed: Allowed): number[] | null {
  let nodes = 0;
  const search = (forced: Map<number, number>, forbidden: Set<number>): number[] | null => {
    if (++nodes > SEARCH_NODE_LIMIT) return null;
    const receivers = secureShuffle(Array.from({ length: n }, (_, i) => i));
    const taken = new Set(forced.values());
    const candidates = Array.from({ length: n }, (_, giver) =>
      forced.has(giver)
        ? [forced.get(giver)!]
        : receivers.filter((receiver) => allowed(giver, receiver) && !taken.has(receiver) && !forbidden.has(giver * n + receiver)),
    );
    const receiverOf = findBipartiteMatching(n, candidates);
    if (!receiverOf) return null;
    const joined = joinCircles(receiverOf, allowed);
    if (joined.length === 1) return joined[0];
    // One circle for everyone cannot contain this smaller one whole: at least one of its steps must go.
    const smallest = circlesOf(receiverOf).sort((a, b) => a.length - b.length)[0];
    const kept = new Map(forced);
    for (const giver of smallest) {
      if (forced.has(giver)) continue;
      const found = search(kept, new Set(forbidden).add(giver * n + receiverOf[giver]));
      if (found) return found;
      kept.set(giver, receiverOf[giver]);
    }
    return null;
  };
  return search(new Map(), new Set());
}

/** One random circle that includes everyone and respects the restrictions, or null. */
function findSingleCircle(n: number, allowed: Allowed): number[] | null {
  for (let attempt = 0; attempt < SHUFFLE_ATTEMPTS; attempt++) {
    const circle = shuffledCircle(n, allowed);
    if (circle) return circle;
  }
  return n <= EXACT_CIRCLE_LIMIT ? countedCircle(n, allowed) : searchedCircle(n, allowed);
}

/**
 * Computes a valid Secret Santa assignment respecting:
 * 1. Minimum 3 participants, maximum MAX_DRAW_PARTICIPANTS
 * 2. No self-assignments (giverId !== receiverId)
 * 3. Directed exclusions (giverId cannot gift to excludedReceiverId)
 * 4. Bijection: each participant gives exactly once and receives exactly once
 * 5. One single circle with the whole group: nobody gives to the person who
 *    gives to them, and no smaller group closes on itself
 *
 * A group that cannot meet all five is refused; it is never drawn halfway.
 *
 * Maximum bipartite matching (Hall's condition) first tells apart restrictions
 * that leave someone without a match. The circle itself comes from shuffling the
 * group until the restrictions hold, which gives every valid circle the same
 * chance; so does counting, for groups of up to EXACT_CIRCLE_LIMIT. Only the
 * bounded search for larger, heavily restricted groups makes no such claim.
 */
export function computeSecretSantaDraw(
  participantIds: string[],
  exclusions: ExclusionRule[] = []
): DrawResult {
  // 1. Validation: count constraints
  if (!participantIds || participantIds.length < 3) {
    return {
      success: false,
      reason: 'Se requieren al menos 3 participantes confirmados para realizar el sorteo.',
    };
  }

  if (participantIds.length > MAX_DRAW_PARTICIPANTS) {
    return {
      success: false,
      reason: `El número máximo de participantes por intercambio es de ${MAX_DRAW_PARTICIPANTS}.`,
    };
  }

  // Deduplicate participants
  const uniqueParticipants = Array.from(new Set(participantIds));
  if (uniqueParticipants.length !== participantIds.length) {
    return {
      success: false,
      reason: 'La lista contiene participantes duplicados.',
    };
  }

  const n = uniqueParticipants.length;

  // Index mapping for fast numeric operations
  const idToIndex = new Map<string, number>();
  uniqueParticipants.forEach((id, idx) => idToIndex.set(id, idx));

  // Build exclusion lookup set
  const exclusionSet = new Set<string>();
  for (const ex of exclusions) {
    if (ex.giverId === ex.excludedReceiverId) {
      continue; // Self-exclusion is already enforced by design
    }
    exclusionSet.add(`${ex.giverId}->${ex.excludedReceiverId}`);
  }

  // Build adjacency list of allowable receivers for each giver
  // Giver u can gift to receiver v iff u !== v AND (u -> v) is not excluded
  const adj: number[][] = Array.from({ length: n }, () => []);
  const candidate = new Uint8Array(n * n);

  for (let u = 0; u < n; u++) {
    const giverId = uniqueParticipants[u];
    for (let v = 0; v < n; v++) {
      if (u === v) continue; // No self-assignment
      const receiverId = uniqueParticipants[v];
      if (!exclusionSet.has(`${giverId}->${receiverId}`)) {
        adj[u].push(v);
        candidate[u * n + v] = 1;
      }
    }

    if (adj[u].length === 0) {
      return {
        success: false,
        reason: 'Una persona no tiene a quién regalar con las restricciones configuradas.',
        participantId: giverId,
        code: 'NO_RECEIVER',
      };
    }
  }

  // Verify in-degrees (each receiver must have at least one candidate giver)
  const inDegree = new Array<number>(n).fill(0);
  for (let u = 0; u < n; u++) {
    for (const v of adj[u]) {
      inDegree[v]++;
    }
  }

  for (let v = 0; v < n; v++) {
    if (inDegree[v] === 0) {
      const receiverId = uniqueParticipants[v];
      return {
        success: false,
        reason: 'Una persona no puede recibir regalo de nadie con las restricciones configuradas.',
        participantId: receiverId,
        code: 'NO_GIVER',
      };
    }
  }

  // 2. Feasibility verification via Maximum Bipartite Matching (Hall's condition)
  // Deterministic run first to ensure whether a perfect matching exists in O(V*E)
  if (!findBipartiteMatching(n, adj)) {
    return {
      success: false,
      reason:
        'Las restricciones no permiten que todas las personas regalen y reciban. Quitá alguna restricción y volvé a intentar.',
      code: 'IMPOSSIBLE',
    };
  }

  // 3. One random circle with the whole group
  const circle = findSingleCircle(n, (giver, receiver) => candidate[giver * n + receiver] === 1);
  if (!circle) {
    return {
      success: false,
      reason:
        'Con estas restricciones no encontramos cómo armar un solo círculo con todo el grupo, sin que dos personas se regalen entre sí. Quitá alguna restricción y volvé a intentar.',
      code: 'NO_SINGLE_CIRCLE',
    };
  }

  // Listed in the participants' order, so the pairs do not tell the circle's order.
  const receiverOf = new Array<number>(n);
  circle.forEach((giver, position) => { receiverOf[giver] = circle[(position + 1) % n]; });
  const pairs: DrawPair[] = receiverOf.map((receiver, giver) => ({
    giverId: uniqueParticipants[giver],
    receiverId: uniqueParticipants[receiver],
  }));

  return { success: true, pairs };
}
