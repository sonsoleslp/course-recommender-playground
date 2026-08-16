import { test } from 'node:test'
import assert from 'node:assert/strict'

import { COURSES, DEFAULT_YOU, PERSONAS, type Persona, type Rating } from '../src/lib/data'
import {
  DEFAULT_SIM_CONFIG,
  DEFAULT_WEIGHTS,
  neighborSimilarities,
  recommendByExample,
  recommendByPreferences,
  recommendCollaborative,
  recommendHybrid,
  recommendItemItem,
  similarCourses,
  trainMF,
  type SimConfig,
} from '../src/lib/recommend'

// -------------------------------------------------------------------------
// helpers
// -------------------------------------------------------------------------
const N = COURSES.length
const approx = (a: number, b: number, eps = 1e-6, msg?: string) =>
  assert.ok(Math.abs(a - b) <= eps, msg ?? `expected ${a} ≈ ${b}`)

// Build a ratings row of the right length from {index: rating} pairs.
const row = (pairs: Record<number, number>): Rating[] =>
  Array.from({ length: N }, (_, i) => (i in pairs ? pairs[i] : null))

const persona = (name: string, pairs: Record<number, number>): Persona => ({
  name,
  blurb: name,
  ratings: row(pairs),
})

const cfg = (o: Partial<SimConfig> = {}): SimConfig => ({ ...DEFAULT_SIM_CONFIG, ...o })

// Course indices (0-based) for readability
const PYTHON = 0
const ML = 1
const DL = 2
const WEB = 3
const SQL = 4
const STATS = 5
const UX = 6

// =========================================================================
// DATA INTEGRITY
// =========================================================================
test('data: every ratings row matches the catalog length', () => {
  assert.equal(DEFAULT_YOU.length, N)
  for (const p of PERSONAS) assert.equal(p.ratings.length, N, `${p.name} row length`)
})

// =========================================================================
// CONTENT-BASED
// =========================================================================
test('content: liking Python ranks the identical-attribute course top with score 1', () => {
  const recs = recommendByExample([1], DEFAULT_WEIGHTS) // course id 1 = Intro to Python
  assert.equal(recs[0].course.id, 4, 'Web Development shares field+modality+difficulty')
  approx(recs[0].score, 1, 1e-9)
})

test('content: liked courses are excluded from their own recommendations', () => {
  const recs = recommendByExample([1, 5], DEFAULT_WEIGHTS)
  const ids = recs.map((r) => r.course.id)
  assert.ok(!ids.includes(1) && !ids.includes(5))
})

test('content: all cosine scores are within [0,1]', () => {
  for (const r of recommendByExample([2], DEFAULT_WEIGHTS)) {
    assert.ok(r.score >= 0 && r.score <= 1.0000001, `score ${r.score}`)
  }
})

test('content: zeroing the field weight removes the field penalty', () => {
  const scoreOf = (recs: ReturnType<typeof recommendByExample>, id: number) =>
    recs.find((r) => r.course.id === id)!.score

  const def = recommendByExample([1], DEFAULT_WEIGHTS)
  const noField = recommendByExample([1], { field: 0, modality: 1, difficulty: 1 })

  // UX (Design/Online/Beginner) differs from Python only in field.
  // With field weighted, UX < Web; with field zeroed, they tie at 1.
  assert.ok(scoreOf(def, 7) < scoreOf(def, 4), 'default: UX below Web')
  approx(scoreOf(noField, 7), scoreOf(noField, 4), 1e-9, 'no-field: UX ties Web')
  approx(scoreOf(noField, 7), 1, 1e-9)
})

test('content: preferences by field surface that field first', () => {
  const recs = recommendByPreferences({ field: 'Data Science' }, DEFAULT_WEIGHTS)
  const top3 = recs.slice(0, 3)
  assert.ok(top3.every((r) => r.course.field === 'Data Science'))
})

test('content: an empty profile yields all-zero scores', () => {
  const recs = recommendByExample([], DEFAULT_WEIGHTS)
  assert.ok(recs.every((r) => r.score === 0))
})

// =========================================================================
// COLLABORATIVE (user-user) — including the reported bug
// =========================================================================
test('collab BUG: one shared course (you 9, them 1) is NOT treated as similar', () => {
  const you = row({ [PYTHON]: 9 })
  const people = [persona('Solo', { [PYTHON]: 1 })]
  const sims = neighborSimilarities(you, people, cfg()) // default minCommon = 2
  assert.equal(sims[0].defined, false, 'single overlap must be untrusted')
  assert.equal(sims[0].coRated, 1)
  // …and it must not drive any recommendation
  const recs = recommendCollaborative(you, people, cfg())
  assert.equal(recs.length, 0)
})

test('collab: the pathology is real — cosine on one shared item IS 1 (why we guard it)', () => {
  const you = row({ [PYTHON]: 9 })
  const people = [persona('Solo', { [PYTHON]: 1 })]
  const sims = neighborSimilarities(you, people, cfg({ metric: 'cosine', minCommon: 1, significance: false }))
  approx(sims[0].sim, 1, 1e-9) // 9 vs 1 look "identical" to raw cosine — the trap
})

test('collab: Pearson captures agreement (+1) and disagreement (−1)', () => {
  const you = row({ [PYTHON]: 1, [ML]: 2, [DL]: 3 })
  const agree = persona('Agree', { [PYTHON]: 2, [ML]: 4, [DL]: 6 }) // scaled → correlated
  const disagree = persona('Disagree', { [PYTHON]: 6, [ML]: 4, [DL]: 2 }) // reversed
  const sims = neighborSimilarities(you, [agree, disagree], cfg({ metric: 'pearson', significance: false }))
  const byName = Object.fromEntries(sims.map((s) => [s.name, s.sim]))
  approx(byName['Agree'], 1, 1e-9)
  approx(byName['Disagree'], -1, 1e-9)
})

test('collab: significance weighting shrinks by min(coRated,k)/k', () => {
  const you = row({ [PYTHON]: 8, [ML]: 6 })
  const p = [persona('Two', { [PYTHON]: 8, [ML]: 6 })] // 2 co-rated, raw cosine = 1
  const sims = neighborSimilarities(you, p, cfg({ metric: 'cosine', significance: true, minCommon: 2, k: 3 }))
  approx(sims[0].rawSim, 1, 1e-9)
  approx(sims[0].sim, 2 / 3, 1e-9) // min(2,3)/3
})

test('collab: cosine prediction equals the hand-computed weighted average', () => {
  const you = row({ [PYTHON]: 8, [ML]: 6 })
  const people = [
    persona('A', { [PYTHON]: 8, [ML]: 6, [DL]: 10 }), // cosine to you = 1
    persona('B', { [PYTHON]: 6, [ML]: 8, [DL]: 4 }), // cosine to you = 0.96
  ]
  const recs = recommendCollaborative(you, people, cfg({ metric: 'cosine', significance: false, minCommon: 2 }))
  const dl = recs.find((r) => r.course.id === COURSES[DL].id)!
  const expected = (1 * 10 + 0.96 * 4) / (1 + 0.96)
  approx(dl.predicted, expected, 1e-6)
  // numerator/denominator exposed for the UI must be consistent
  approx(dl.numerator / dl.denominator, dl.predicted, 1e-9)
})

test('collab: negatively-similar neighbours never contribute', () => {
  const you = row({ [PYTHON]: 9, [ML]: 8, [SQL]: 7 })
  const people = [
    persona('Opposite', { [PYTHON]: 2, [ML]: 3, [SQL]: 4, [DL]: 10 }), // anti-correlated, rated DL high
  ]
  const recs = recommendCollaborative(you, people, cfg({ metric: 'pearson' }))
  // The only neighbour is negatively correlated → nothing recommended from them
  assert.equal(recs.length, 0)
})

test('collab: predictions stay within [1,10], exclude already-rated, and are sorted', () => {
  const recs = recommendCollaborative([...DEFAULT_YOU], PERSONAS, cfg())
  for (const r of recs) {
    assert.ok(r.predicted >= 1 && r.predicted <= 10, `predicted ${r.predicted}`)
    const idx = COURSES.findIndex((c) => c.id === r.course.id)
    assert.equal(DEFAULT_YOU[idx], null, 'must be an unrated course')
  }
  const preds = recs.map((r) => r.predicted)
  assert.deepEqual(preds, [...preds].sort((a, b) => b - a))
})

test('collab: neighbour list is sorted by descending similarity', () => {
  const sims = neighborSimilarities([...DEFAULT_YOU], PERSONAS, cfg())
  const vals = sims.map((s) => s.sim)
  assert.deepEqual(vals, [...vals].sort((a, b) => b - a))
})

// =========================================================================
// ITEM-ITEM
// =========================================================================
test('item-item: a course whose column matches a highly-rated course is recommended', () => {
  const you = row({ [PYTHON]: 9 }) // you rated Python high, ML unrated
  const people = [
    persona('A', { [PYTHON]: 8, [ML]: 8 }),
    persona('B', { [PYTHON]: 6, [ML]: 6 }),
    persona('C', { [PYTHON]: 10, [ML]: 10 }), // ML column == Python column → sim 1
  ]
  const recs = recommendItemItem(you, people, false)
  const ml = recs.find((r) => r.course.id === COURSES[ML].id)!
  approx(ml.predicted, 9, 1e-9) // sim 1 × your Python rating 9
  assert.equal(ml.basis[0].course.id, COURSES[PYTHON].id)
})

test('item-item: similarCourses excludes the focus course and is sorted', () => {
  const list = similarCourses([...DEFAULT_YOU], PERSONAS, PYTHON, true)
  assert.ok(list.every((x) => x.course.id !== COURSES[PYTHON].id))
  const sims = list.map((x) => x.sim)
  assert.deepEqual(sims, [...sims].sort((a, b) => b - a))
})

test('item-item: predictions are bounded and exclude rated courses', () => {
  const recs = recommendItemItem([...DEFAULT_YOU], PERSONAS, true)
  for (const r of recs) {
    assert.ok(r.predicted >= 1 && r.predicted <= 10)
    const idx = COURSES.findIndex((c) => c.id === r.course.id)
    assert.equal(DEFAULT_YOU[idx], null)
  }
})

// =========================================================================
// MATRIX FACTORIZATION
// =========================================================================
test('mf: training reduces reconstruction error', () => {
  const mf = trainMF([...DEFAULT_YOU], PERSONAS, { k: 2, epochs: 200, lr: 0.02, reg: 0.05, seed: 42 })
  assert.ok(mf.rmseHistory.at(-1)! < mf.rmseHistory[0], 'RMSE should drop')
  assert.ok(mf.rmseHistory.at(-1)! < 2, `final RMSE ${mf.rmseHistory.at(-1)} should be small`)
})

test('mf: more epochs do not increase final error', () => {
  const few = trainMF([...DEFAULT_YOU], PERSONAS, { k: 2, epochs: 5, lr: 0.02, reg: 0.05, seed: 42 })
  const many = trainMF([...DEFAULT_YOU], PERSONAS, { k: 2, epochs: 300, lr: 0.02, reg: 0.05, seed: 42 })
  assert.ok(many.rmseHistory.at(-1)! <= few.rmseHistory.at(-1)! + 1e-9)
})

test('mf: same seed is deterministic, different seed diverges', () => {
  const a = trainMF([...DEFAULT_YOU], PERSONAS, { k: 2, epochs: 50, lr: 0.02, reg: 0.05, seed: 42 })
  const b = trainMF([...DEFAULT_YOU], PERSONAS, { k: 2, epochs: 50, lr: 0.02, reg: 0.05, seed: 42 })
  const c = trainMF([...DEFAULT_YOU], PERSONAS, { k: 2, epochs: 50, lr: 0.02, reg: 0.05, seed: 7 })
  assert.deepEqual(a.userVecs, b.userVecs)
  assert.notDeepEqual(a.userVecs, c.userVecs)
})

test('mf: shapes are correct and recommendations exclude rated courses', () => {
  const mf = trainMF([...DEFAULT_YOU], PERSONAS, { k: 2, epochs: 100, lr: 0.02, reg: 0.05, seed: 1 })
  assert.equal(mf.userVecs.length, PERSONAS.length + 1) // +1 for "You"
  assert.equal(mf.itemVecs.length, N)
  assert.equal(mf.userVecs[0].length, 2)
  for (const r of mf.recommendations) {
    const idx = COURSES.findIndex((c) => c.id === r.course.id)
    assert.equal(DEFAULT_YOU[idx], null)
    assert.ok(r.predicted >= 1 && r.predicted <= 10)
  }
})

// =========================================================================
// HYBRID
// =========================================================================
test('hybrid: α=0 is pure content, α=1 is pure collaborative', () => {
  const contentOnly = recommendHybrid([...DEFAULT_YOU], PERSONAS, 0, DEFAULT_SIM_CONFIG)
  const collabOnly = recommendHybrid([...DEFAULT_YOU], PERSONAS, 1, DEFAULT_SIM_CONFIG)
  for (const r of contentOnly) approx(r.score, r.content, 1e-9)
  for (const r of collabOnly) approx(r.score, r.collab, 1e-9)
})

test('hybrid: blend is the convex combination α·collab + (1−α)·content', () => {
  const a = 0.35
  const recs = recommendHybrid([...DEFAULT_YOU], PERSONAS, a, DEFAULT_SIM_CONFIG)
  for (const r of recs) approx(r.score, a * r.collab + (1 - a) * r.content, 1e-9)
})

test('hybrid: results exclude rated courses and are sorted by score', () => {
  const recs = recommendHybrid([...DEFAULT_YOU], PERSONAS, 0.5, DEFAULT_SIM_CONFIG)
  for (const r of recs) {
    const idx = COURSES.findIndex((c) => c.id === r.course.id)
    assert.equal(DEFAULT_YOU[idx], null)
  }
  const s = recs.map((r) => r.score)
  assert.deepEqual(s, [...s].sort((x, y) => y - x))
})

// =========================================================================
// COLD START
// =========================================================================
test('cold-start: a brand-new learner gets NO collaborative recommendations', () => {
  const empty = row({})
  assert.equal(recommendCollaborative(empty, PERSONAS, cfg()).length, 0)
  assert.ok(neighborSimilarities(empty, PERSONAS, cfg()).every((s) => !s.defined))
})

test('cold-start: content-based still works from day one', () => {
  const recs = recommendByPreferences({ field: 'Data Science', difficulty: 'Beginner' }, DEFAULT_WEIGHTS)
  assert.ok(recs.some((r) => r.score > 0))
})

test('cold-start: collaborative "wakes up" once there is enough overlap', () => {
  // Rate two courses that Ava/Diego also rated, with real variance (a constant
  // rater has zero variance and Pearson rightly refuses it — see next test).
  const you = row({ [PYTHON]: 7, [ML]: 9 })
  const recs = recommendCollaborative(you, PERSONAS, cfg())
  assert.ok(recs.length > 0, 'should now be able to recommend')
})

test('cold-start: Pearson refuses a constant rater (zero variance is undefined)', () => {
  const flat = row({ [PYTHON]: 9, [ML]: 9 }) // rates everything the same
  const sims = neighborSimilarities(flat, PERSONAS, cfg({ metric: 'pearson' }))
  assert.ok(sims.every((s) => !s.defined), 'no correlation is defined for a flat rater')
  // …but cosine, which does not center, can still work.
  const cos = neighborSimilarities(flat, PERSONAS, cfg({ metric: 'cosine' }))
  assert.ok(cos.some((s) => s.defined))
})
