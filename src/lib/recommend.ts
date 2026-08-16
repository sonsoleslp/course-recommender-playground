// ---------------------------------------------------------------------------
// Pure recommendation logic. No React in here — just the maths, so it is easy
// to read, test and reason about.
//
//   1. Content-based filtering  — recommend by course *characteristics*
//                                 (field / modality / difficulty), using
//                                 cosine similarity over one-hot features.
//   2. Collaborative filtering  — recommend by *other people's ratings*,
//                                 using user-user similarity (cosine or
//                                 Pearson) and a similarity-weighted average.
// ---------------------------------------------------------------------------

import {
  COURSES,
  DIFFICULTIES,
  FIELDS,
  MODALITIES,
  YOU_NAME,
  courseById,
  type Course,
  type Difficulty,
  type Field,
  type Modality,
  type Persona,
  type Rating,
} from './data'

// ===========================================================================
// Shared vector helpers
// ===========================================================================

const dot = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + v * b[i], 0)

const norm = (a: number[]) => Math.sqrt(dot(a, a))

function cosine(a: number[], b: number[]): number {
  const d = norm(a) * norm(b)
  return d === 0 ? 0 : dot(a, b) / d
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

// ===========================================================================
// 1. CONTENT-BASED FILTERING
// ===========================================================================

export interface Weights {
  field: number
  modality: number
  difficulty: number
}

export const DEFAULT_WEIGHTS: Weights = { field: 1, modality: 1, difficulty: 1 }

// One course as a weighted one-hot vector: [fields(5) | modalities(3) | difficulties(3)].
function courseVector(c: Course, w: Weights): number[] {
  return [
    ...FIELDS.map((f) => (f === c.field ? w.field : 0)),
    ...MODALITIES.map((m) => (m === c.modality ? w.modality : 0)),
    ...DIFFICULTIES.map((d) => (d === c.difficulty ? w.difficulty : 0)),
  ]
}

// A profile built directly from stated preferences ("Any" == undefined == 0s).
export interface Preferences {
  field?: Field
  modality?: Modality
  difficulty?: Difficulty
}

function preferenceVector(p: Preferences, w: Weights): number[] {
  return [
    ...FIELDS.map((f) => (p.field === f ? w.field : 0)),
    ...MODALITIES.map((m) => (p.modality === m ? w.modality : 0)),
    ...DIFFICULTIES.map((d) => (p.difficulty === d ? w.difficulty : 0)),
  ]
}

// Average the vectors of the courses a learner already likes → a "taste profile".
function profileFromLiked(likedIds: number[], w: Weights): number[] {
  if (likedIds.length === 0) return new Array(FIELDS.length + MODALITIES.length + DIFFICULTIES.length).fill(0)
  const vecs = likedIds.map((id) => courseVector(courseById(id), w))
  const len = vecs[0].length
  return Array.from({ length: len }, (_, i) => vecs.reduce((s, v) => s + v[i], 0) / vecs.length)
}

export interface ContentRec {
  course: Course
  score: number // cosine similarity, 0..1
  // How much each attribute group contributed to the (un-normalized) match.
  contrib: { field: number; modality: number; difficulty: number }
}

// Split a dot product into per-group contributions for the explanation bars.
function groupContrib(profile: number[], v: number[]) {
  const nf = FIELDS.length
  const nm = MODALITIES.length
  const field = dot(profile.slice(0, nf), v.slice(0, nf))
  const modality = dot(profile.slice(nf, nf + nm), v.slice(nf, nf + nm))
  const difficulty = dot(profile.slice(nf + nm), v.slice(nf + nm))
  return { field, modality, difficulty }
}

function rankByProfile(profile: number[], w: Weights, excludeIds: number[]): ContentRec[] {
  return COURSES.filter((c) => !excludeIds.includes(c.id))
    .map((course) => {
      const v = courseVector(course, w)
      return { course, score: cosine(profile, v), contrib: groupContrib(profile, v) }
    })
    .sort((a, b) => b.score - a.score)
}

// Public entry points ------------------------------------------------------

export function recommendByExample(likedIds: number[], w: Weights): ContentRec[] {
  const profile = profileFromLiked(likedIds, w)
  return rankByProfile(profile, w, likedIds)
}

export function recommendByPreferences(p: Preferences, w: Weights): ContentRec[] {
  const profile = preferenceVector(p, w)
  return rankByProfile(profile, w, [])
}

// ===========================================================================
// 2. COLLABORATIVE FILTERING (user-user)
// ===========================================================================

export type SimMetric = 'cosine' | 'pearson'

export interface SimConfig {
  metric: SimMetric
  significance: boolean // shrink similarities that rest on few co-rated courses
  minCommon: number // fewer courses in common than this → similarity is untrusted
  k: number // significance constant: full trust is reached at k co-rated courses
}

export const DEFAULT_SIM_CONFIG: SimConfig = {
  metric: 'pearson',
  significance: true,
  minCommon: 2,
  k: 3,
}

export interface NeighborSim {
  name: string
  blurb: string
  index: number // persona index
  sim: number // effective similarity actually used (−1..1)
  rawSim: number // similarity before significance weighting
  coRated: number // number of courses both rated
  defined: boolean // false when there is too little in common to trust
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0)

interface SimResult {
  rawSim: number // similarity before significance weighting
  sim: number // effective similarity (after significance weighting)
  coRated: number
  defined: boolean
}

const UNDEFINED_SIM: SimResult = { rawSim: 0, sim: 0, coRated: 0, defined: false }

// Similarity between "you" and one other user over the courses they BOTH rated.
function userSimilarity(you: Rating[], other: Rating[], cfg: SimConfig): SimResult {
  const a: number[] = []
  const b: number[] = []
  for (let i = 0; i < you.length; i++) {
    if (you[i] != null && other[i] != null) {
      a.push(you[i] as number)
      b.push(other[i] as number)
    }
  }
  const coRated = a.length

  // Too little in common to say anything trustworthy. With a single shared
  // course, cosine is *always* 1 (both 1-D vectors point the same way) — which
  // is exactly the "9 vs 1 but similarity 1" pitfall — so we refuse to guess.
  if (coRated < cfg.minCommon) return { ...UNDEFINED_SIM, coRated }

  let rawSim: number
  if (cfg.metric === 'cosine') {
    rawSim = cosine(a, b)
  } else {
    // Pearson = cosine of the mean-centered vectors (over the co-rated items).
    const ca = a.map((x) => x - mean(a))
    const cb = b.map((x) => x - mean(b))
    // Zero variance (e.g. someone rated every shared course the same) → the
    // correlation is undefined, not zero. Exclude rather than fabricate.
    if (norm(ca) === 0 || norm(cb) === 0) return { ...UNDEFINED_SIM, coRated }
    rawSim = cosine(ca, cb)
  }

  // Significance weighting: down-weight similarities built on few co-ratings.
  // shrink = min(coRated, k) / k  → reaches 1 once there are k shared courses.
  const shrink = cfg.significance ? Math.min(coRated, cfg.k) / cfg.k : 1
  return { rawSim, sim: rawSim * shrink, coRated, defined: true }
}

export function neighborSimilarities(
  you: Rating[],
  personas: Persona[],
  cfg: SimConfig,
): NeighborSim[] {
  return personas
    .map((p, index) => {
      const { sim, rawSim, coRated, defined } = userSimilarity(you, p.ratings, cfg)
      return { name: p.name, blurb: p.blurb, index, sim, rawSim, coRated, defined }
    })
    .sort((x, y) => y.sim - x.sim)
}

export interface Contributor {
  name: string
  index: number
  sim: number
  rating: number
  weighted: number // signed contribution to the numerator
}

export interface CollabRec {
  course: Course
  predicted: number // predicted rating on the 1..10 scale
  contributors: Contributor[]
  // The pieces of the prediction, exposed so the UI can show the actual maths.
  metric: SimMetric
  baseline: number // 0 for cosine; your average rating for Pearson
  numerator: number
  denominator: number
}

// Predict a rating for every course "you" have NOT rated, then rank them.
export function recommendCollaborative(
  you: Rating[],
  personas: Persona[],
  cfg: SimConfig,
): CollabRec[] {
  const metric = cfg.metric
  const sims = personas.map((p) => userSimilarity(you, p.ratings, cfg).sim)
  const youMean = mean(you.filter((r): r is number => r != null))
  const personaMeans = personas.map((p) => mean(p.ratings.filter((r): r is number => r != null)))

  const recs: CollabRec[] = []

  for (let j = 0; j < COURSES.length; j++) {
    if (you[j] != null) continue // already rated → not a recommendation

    // Only trust neighbours who rated this course AND are positively similar.
    const contributors: Contributor[] = []
    let num = 0
    let den = 0
    for (let p = 0; p < personas.length; p++) {
      const r = personas[p].ratings[j]
      const sim = sims[p]
      if (r == null || sim <= 0) continue

      const weighted = metric === 'pearson' ? sim * (r - personaMeans[p]) : sim * r
      num += weighted
      den += metric === 'pearson' ? Math.abs(sim) : sim
      contributors.push({ name: personas[p].name, index: p, sim, rating: r, weighted })
    }

    if (den === 0) continue // nobody similar has an opinion → cannot predict

    let predicted = metric === 'pearson' ? youMean + num / den : num / den
    predicted = Math.max(1, Math.min(10, predicted))

    contributors.sort((a, b) => b.sim - a.sim)
    recs.push({
      course: courseById(COURSES[j].id),
      predicted,
      contributors,
      metric,
      baseline: metric === 'pearson' ? youMean : 0,
      numerator: num,
      denominator: den,
    })
  }

  return recs.sort((a, b) => b.predicted - a.predicted)
}

// ===========================================================================
// 3. ITEM-ITEM COLLABORATIVE FILTERING
//
// Instead of "people like you", this asks "courses like the ones you rated".
// Course similarity comes from how the WHOLE crowd rated the two courses.
// ===========================================================================

// Stack "You" (row 0) on top of the personas → the full ratings matrix.
function allRows(you: Rating[], personas: Persona[]): Rating[][] {
  return [you, ...personas.map((p) => p.ratings)]
}

// Similarity of two courses over the users who rated BOTH. "Adjusted" cosine
// subtracts each user's own average first, cancelling out easy/harsh raters.
function itemSimilarity(rows: Rating[][], i: number, j: number, adjusted: boolean): number {
  const a: number[] = []
  const b: number[] = []
  for (const row of rows) {
    const ri = row[i]
    const rj = row[j]
    if (ri == null || rj == null) continue
    if (adjusted) {
      const m = mean(row.filter((x): x is number => x != null))
      a.push(ri - m)
      b.push(rj - m)
    } else {
      a.push(ri)
      b.push(rj)
    }
  }
  if (a.length < 2 || norm(a) === 0 || norm(b) === 0) return 0
  return cosine(a, b)
}

export interface ItemBasis {
  course: Course
  yourRating: number
  sim: number
}

export interface ItemItemRec {
  course: Course
  predicted: number
  basis: ItemBasis[] // the courses you rated that drove this prediction
}

export function recommendItemItem(
  you: Rating[],
  personas: Persona[],
  adjusted = true,
): ItemItemRec[] {
  const rows = allRows(you, personas)
  const recs: ItemItemRec[] = []

  for (let j = 0; j < COURSES.length; j++) {
    if (you[j] != null) continue

    let num = 0
    let den = 0
    const basis: ItemBasis[] = []
    for (let i = 0; i < COURSES.length; i++) {
      if (i === j || you[i] == null) continue
      const sim = itemSimilarity(rows, i, j, adjusted)
      if (sim <= 0) continue
      const yr = you[i] as number
      num += sim * yr
      den += sim
      basis.push({ course: courseById(COURSES[i].id), yourRating: yr, sim })
    }
    if (den === 0) continue

    basis.sort((a, b) => b.sim - a.sim)
    recs.push({ course: courseById(COURSES[j].id), predicted: clamp(num / den, 1, 10), basis })
  }

  return recs.sort((a, b) => b.predicted - a.predicted)
}

// Similarity of one course to all others — powers the "similar courses" list.
export function similarCourses(
  you: Rating[],
  personas: Persona[],
  courseIndex: number,
  adjusted = true,
): { course: Course; sim: number }[] {
  const rows = allRows(you, personas)
  return COURSES.map((c, i) => ({ course: c, sim: i === courseIndex ? 1 : itemSimilarity(rows, courseIndex, i, adjusted) }))
    .filter((x) => x.course.id !== COURSES[courseIndex].id)
    .sort((a, b) => b.sim - a.sim)
}

// ===========================================================================
// 4. MATRIX FACTORIZATION (latent factors, trained with SGD)
//
// Learn a k-dim vector for every learner and every course such that
//   rating ≈ globalMean + (learner vector) · (course vector).
// The learned vectors place learners and courses in the same latent space.
// ===========================================================================

export interface MFConfig {
  k: number // number of latent factors (2 → plottable)
  epochs: number
  lr: number // learning rate
  reg: number // L2 regularization
  seed: number
}

export const DEFAULT_MF_CONFIG: MFConfig = { k: 2, epochs: 200, lr: 0.02, reg: 0.05, seed: 42 }

export interface MFResult {
  userVecs: number[][] // [nUsers][k]; row 0 is "You"
  itemVecs: number[][] // [nItems][k]
  userNames: string[]
  globalMean: number
  rmseHistory: number[]
  recommendations: { course: Course; predicted: number }[]
}

// Small deterministic PRNG so the latent plot is stable across renders.
function mulberry32(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function trainMF(you: Rating[], personas: Persona[], cfg: MFConfig): MFResult {
  const rows = allRows(you, personas)
  const nUsers = rows.length
  const nItems = COURSES.length

  const observed: [number, number, number][] = []
  let sum = 0
  for (let u = 0; u < nUsers; u++) {
    for (let i = 0; i < nItems; i++) {
      const r = rows[u][i]
      if (r != null) {
        observed.push([u, i, r])
        sum += r
      }
    }
  }
  const mu = observed.length ? sum / observed.length : 0

  const rnd = mulberry32(cfg.seed)
  const init = () => (rnd() - 0.5) * 0.1
  const P = Array.from({ length: nUsers }, () => Array.from({ length: cfg.k }, init))
  const Q = Array.from({ length: nItems }, () => Array.from({ length: cfg.k }, init))

  const predict = (u: number, i: number) => {
    let s = mu
    for (let f = 0; f < cfg.k; f++) s += P[u][f] * Q[i][f]
    return s
  }

  const rmseHistory: number[] = []
  for (let e = 0; e < cfg.epochs; e++) {
    for (const [u, i, r] of observed) {
      const err = r - predict(u, i)
      for (let f = 0; f < cfg.k; f++) {
        const pf = P[u][f]
        const qf = Q[i][f]
        P[u][f] += cfg.lr * (err * qf - cfg.reg * pf)
        Q[i][f] += cfg.lr * (err * pf - cfg.reg * qf)
      }
    }
    let se = 0
    for (const [u, i, r] of observed) se += (r - predict(u, i)) ** 2
    rmseHistory.push(Math.sqrt(se / Math.max(1, observed.length)))
  }

  const recommendations = COURSES.map((c, i) => ({ course: c, index: i }))
    .filter(({ index }) => you[index] == null)
    .map(({ course, index }) => ({ course, predicted: clamp(predict(0, index), 1, 10) }))
    .sort((a, b) => b.predicted - a.predicted)

  return {
    userVecs: P,
    itemVecs: Q,
    userNames: [YOU_NAME, ...personas.map((p) => p.name)],
    globalMean: mu,
    rmseHistory,
    recommendations,
  }
}

// ===========================================================================
// 5. HYBRID (content + collaborative)
//
// Blend the two families with a mixing weight α:
//   score = α · collaborative + (1 − α) · content-based
// Both components are normalised to 0..1 so the slider is meaningful.
// ===========================================================================

export interface HybridRec {
  course: Course
  content: number // 0..1
  collab: number // 0..1
  hasCollab: boolean
  score: number // blended 0..1
}

export function recommendHybrid(
  you: Rating[],
  personas: Persona[],
  alpha: number,
  simCfg: SimConfig,
): HybridRec[] {
  // Content taste = the courses you rated highly (≥ 7).
  const likedIds = COURSES.filter((_, i) => you[i] != null && (you[i] as number) >= 7).map((c) => c.id)
  const content = new Map<number, number>()
  if (likedIds.length) {
    recommendByExample(likedIds, DEFAULT_WEIGHTS).forEach((r) => content.set(r.course.id, r.score))
  }

  const collab = new Map<number, number>()
  recommendCollaborative(you, personas, simCfg).forEach((r) => collab.set(r.course.id, r.predicted / 10))

  return COURSES.filter((_, i) => you[i] == null)
    .map((c) => {
      const cont = content.get(c.id) ?? 0
      const cf = collab.get(c.id)
      const collabScore = cf ?? 0
      return {
        course: c,
        content: cont,
        collab: collabScore,
        hasCollab: cf != null,
        score: alpha * collabScore + (1 - alpha) * cont,
      }
    })
    .sort((a, b) => b.score - a.score)
}
