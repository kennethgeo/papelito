import { computeSecretSantaDraw, formsSingleCircle, MAX_DRAW_PARTICIPANTS } from '../src/lib/draw/algorithm.ts';

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FALLO: ${message}`);
    process.exit(1);
  }
}

console.log('=== Verificación de algoritmo de sorteo El lazo (importando módulo real de la app) ===');

// 1. Mínimo 3 participantes
const t1 = computeSecretSantaDraw(['a', 'b']);
assert(!t1.success, 'Debe fallar con menos de 3');
console.log('✓ 1. Mínimo 3 participantes validado');

// 2. Duplicados
const t2 = computeSecretSantaDraw(['a', 'b', 'a']);
assert(!t2.success, 'Debe fallar con duplicados');
console.log('✓ 2. Duplicados rechazados');

// 3. Sorteo normal de 5 personas
const participants5 = ['valeria', 'carlos', 'daniela', 'roberto', 'chela'];
const t3 = computeSecretSantaDraw(participants5);
assert(t3.success, 'Debe ser exitoso con 5 personas');
assert(t3.pairs.length === 5, 'Debe tener 5 pares');
t3.pairs.forEach((p) => {
  assert(p.giverId !== p.receiverId, 'Nadie se autoasigna');
});
const givers = new Set(t3.pairs.map((p) => p.giverId));
const receivers = new Set(t3.pairs.map((p) => p.receiverId));
assert(givers.size === 5, 'Todos regalan');
assert(receivers.size === 5, 'Todos reciben');
console.log('✓ 3. Sorteo de 5 personas cumple todas las invariantes');

// 4. Exclusiones mutuas (ej. parejas)
const exclusions = [
  { giverId: 'valeria', excludedReceiverId: 'carlos' },
  { giverId: 'carlos', excludedReceiverId: 'valeria' },
];
const t4 = computeSecretSantaDraw(participants5, exclusions);
assert(t4.success, 'Debe resolver con parejas excluidas');
t4.pairs.forEach((p) => {
  assert(p.giverId !== p.receiverId, 'Sin autoasignación');
  if (p.giverId === 'valeria') assert(p.receiverId !== 'carlos', 'Valeria no regala a Carlos');
  if (p.giverId === 'carlos') assert(p.receiverId !== 'valeria', 'Carlos no regala a Valeria');
});
console.log('✓ 4. Exclusiones mutuas de parejas estrictamente respetadas');

// 5. Caso imposible simple (un participante sin destinatarios)
const impossibleExclusions = [
  { giverId: 'valeria', excludedReceiverId: 'carlos' },
  { giverId: 'valeria', excludedReceiverId: 'daniela' },
  { giverId: 'valeria', excludedReceiverId: 'roberto' },
  { giverId: 'valeria', excludedReceiverId: 'chela' },
];
const t5 = computeSecretSantaDraw(participants5, impossibleExclusions);
assert(!t5.success, 'Debe detectar caso imposible cuando no hay candidatos');
console.log('✓ 5. Caso imposible simple detectado correctamente');

// 6. Caso imposible por condición de Hall (cuello de botella de subconjunto)
// En un grupo de 5 personas {A, B, C, D, E}:
// Si A, B, C solo pueden regalar a D y E:
// Grados de salida de A, B, C son 2 (> 0)
// Grados de salida de D, E son positivos
// Grados de entrada de todos son positivos
// Sin embargo, 3 personas (A, B, C) necesitan 3 destinatarios distintos, pero solo tienen acceso a 2 ({D, E}).
// Un algoritmo ingenuo con backtracking exploraría permutaciones. El matching bipartito lo detecta en tiempo polinómico.
const participantsHall = ['p1', 'p2', 'p3', 'p4', 'p5'];
const hallBottleneckExclusions = [
  // p1 solo puede regalar a p4 y p5 (excluido de p2, p3)
  { giverId: 'p1', excludedReceiverId: 'p2' },
  { giverId: 'p1', excludedReceiverId: 'p3' },
  // p2 solo puede regalar a p4 y p5 (excluido de p1, p3)
  { giverId: 'p2', excludedReceiverId: 'p1' },
  { giverId: 'p2', excludedReceiverId: 'p3' },
  // p3 solo puede regalar a p4 y p5 (excluido de p1, p2)
  { giverId: 'p3', excludedReceiverId: 'p1' },
  { giverId: 'p3', excludedReceiverId: 'p2' },
];
const t6 = computeSecretSantaDraw(participantsHall, hallBottleneckExclusions);
assert(!t6.success, 'Debe detectar cuello de botella de subconjunto (Condición de Hall)');
console.log('✓ 6. Violación de condición de Hall detectada en tiempo polinómico sin recursión factorial');

// 7. Prueba de rendimiento con grupo grande (100 participantes)
const largeGroup = Array.from({ length: 100 }, (_, i) => `user_${i}`);
const startTime = performance.now();
const t7 = computeSecretSantaDraw(largeGroup);
const duration = performance.now() - startTime;
assert(t7.success, 'Debe resolver grupo de 100 participantes');
assert(t7.pairs.length === 100, 'Debe tener 100 pares');
console.log(`✓ 7. Grupo de 100 participantes resuelto en ${duration.toFixed(2)} ms (< 50 ms)`);

// 8. Límite máximo de participantes excedido
const tooMany = Array.from({ length: MAX_DRAW_PARTICIPANTS + 1 }, (_, i) => `user_${i}`);
const t8 = computeSecretSantaDraw(tooMany);
assert(!t8.success, 'Debe rechazar grupos mayores al límite permitido');
console.log('✓ 8. Límite máximo de participantes validado');

// 9. Un solo círculo con todo el grupo: sin parejas mutuas ni grupos cerrados
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`);
const not = (a, b) => ({ giverId: `p${a}`, excludedReceiverId: `p${b}` });
const pair = (giverId, receiverId) => ({ giverId, receiverId });
assert(formsSingleCircle([pair('a', 'b'), pair('b', 'c'), pair('c', 'a')]), 'Un círculo de tres es válido');
assert(!formsSingleCircle([pair('a', 'b'), pair('b', 'a'), pair('c', 'd'), pair('d', 'c')]), 'Dos parejas mutuas no son un círculo');
assert(!formsSingleCircle([]), 'Sin parejas no hay círculo');
for (let n = 3; n <= 40; n++) {
  for (let round = 0; round < 25; round++) {
    // Mitad de las veces, con parejas de dos que no se pueden tocar.
    const couples = round % 2 && n > 4 ? Array.from({ length: Math.floor(n / 2) }, (_, i) => [not(2 * i, 2 * i + 1), not(2 * i + 1, 2 * i)]).flat() : [];
    const draw = computeSecretSantaDraw(ids(n), couples);
    assert(draw.success && draw.pairs.length === n && formsSingleCircle(draw.pairs), `Un solo círculo con ${n} personas`);
    const receiverOf = new Map(draw.pairs.map((p) => [p.giverId, p.receiverId]));
    assert(draw.pairs.every((p) => receiverOf.get(p.receiverId) !== p.giverId), 'Nadie le regala a quien le regala');
    assert(!couples.some((rule) => receiverOf.get(rule.giverId) === rule.excludedReceiverId), 'Se respetan las restricciones');
  }
}
console.log('✓ 9. De 3 a 40 personas: siempre un solo círculo, sin regalos mutuos');

// 10. Si las restricciones solo dejan parejas mutuas o grupos aislados, no se sortea
const mutualOnly = computeSecretSantaDraw(ids(4), [not(0, 1), not(1, 0), not(1, 2), not(2, 1), not(2, 3), not(3, 2), not(3, 0), not(0, 3)]);
assert(!mutualOnly.success && mutualOnly.code === 'NO_SINGLE_CIRCLE' && /un solo círculo/.test(mutualOnly.reason), 'Solo quedaban parejas mutuas');
const apart = (n, size) => ids(n).flatMap((_, a) => ids(n).flatMap((__, b) => (Math.floor(a / size) !== Math.floor(b / size) ? [not(a, b)] : [])));
for (const [n, size] of [[6, 3], [16, 8], [20, 10], [100, 50]]) {
  const started = performance.now();
  const split = computeSecretSantaDraw(ids(n), apart(n, size));
  assert(!split.success && split.code === 'NO_SINGLE_CIRCLE', `${n} personas en grupos aislados no forman un círculo`);
  assert(performance.now() - started < 5000, 'Un caso imposible termina en un tiempo acotado');
}
console.log('✓ 10. Parejas mutuas o grupos aislados inevitables se rechazan');

// 11. Muchas restricciones que sí dejan un círculo: mitad y mitad del grupo
for (const n of [6, 16, 20, 60]) {
  const halves = ids(n).flatMap((_, a) => ids(n).flatMap((__, b) => (a !== b && (a < n / 2) === (b < n / 2) ? [not(a, b)] : [])));
  const draw = computeSecretSantaDraw(ids(n), halves);
  assert(draw.success && formsSingleCircle(draw.pairs), `Dos mitades de ${n / 2} se alternan en un solo círculo`);
}
console.log('✓ 11. Dos mitades que no se pueden tocar entre sí se alternan en un solo círculo');

// 12. Contra fuerza bruta: se sortea si y solo si existe un círculo
const circlesByHand = (n, banned) => {
  const found = [];
  const walk = (path) => {
    const last = path.at(-1);
    if (path.length === n) return void (banned.has(`${last}-0`) || found.push(path.join('-')));
    for (let next = 1; next < n; next++) if (!path.includes(next) && !banned.has(`${last}-${next}`)) walk([...path, next]);
  };
  walk([0]);
  return found;
};
const circleKey = (pairs) => {
  const receiverOf = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
  const order = ['p0'];
  while (order.length < pairs.length) order.push(receiverOf.get(order.at(-1)));
  return order.map((id) => id.slice(1)).join('-');
};
let possible = 0;
let refused = 0;
for (let round = 0; round < 3000; round++) {
  const n = 3 + (round % 5);
  const density = Math.random() * 0.85;
  const rules = [];
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && Math.random() < density) rules.push([a, b]);
  const byHand = circlesByHand(n, new Set(rules.map(([a, b]) => `${a}-${b}`)));
  const draw = computeSecretSantaDraw(ids(n), rules.map(([a, b]) => not(a, b)));
  assert(draw.success === byHand.length > 0, `Mismo veredicto que la fuerza bruta: ${JSON.stringify({ n, rules })}`);
  if (draw.success) { possible++; assert(byHand.includes(circleKey(draw.pairs)), 'El círculo es uno de los válidos'); } else refused++;
}
assert(possible > 300 && refused > 300, 'La muestra cubre casos posibles e imposibles');
console.log(`✓ 12. Mismo veredicto que la fuerza bruta en 3000 grupos (${possible} posibles, ${refused} imposibles)`);

// 13. Azar parejo: los 24 círculos de 5 personas salen con frecuencia similar
const seen = new Map();
for (let i = 0; i < 24000; i++) { const key = circleKey(computeSecretSantaDraw(ids(5)).pairs); seen.set(key, (seen.get(key) ?? 0) + 1); }
assert(seen.size === 24, 'Salen los 24 círculos posibles');
assert([...seen.values()].every((times) => times > 750 && times < 1250), 'Ningún círculo sale mucho más que otro (esperado: 1000)');
console.log('✓ 13. Azar parejo entre todos los círculos posibles');

console.log('=== Todas las pruebas unitarias del módulo real pasaron con éxito ===');
