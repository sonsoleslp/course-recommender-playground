import { useMemo, useState } from 'react'
import {
  COURSES,
  DIFFICULTIES,
  FIELDS,
  FIELD_COLOR,
  MODALITIES,
  courseById,
  type Difficulty,
  type Field,
  type Modality,
} from '../lib/data'
import {
  DEFAULT_WEIGHTS,
  recommendByExample,
  recommendByPreferences,
  type ContentRec,
  type Preferences,
  type Weights,
} from '../lib/recommend'
import { Icon } from './Icon'

type Mode = 'example' | 'prefs'

function CourseChips({ course }: { course: (typeof COURSES)[number] }) {
  return (
    <div className="tagrow">
      <span className="tag field" style={{ '--fc': FIELD_COLOR[course.field] } as React.CSSProperties}>
        {course.field}
      </span>
      <span className="tag">{course.modality}</span>
      <span className="tag">{course.difficulty}</span>
    </div>
  )
}

interface ProfileGroup {
  label: string
  items: { value: string; share: number }[]
}

// Turn the current taste into a human-readable breakdown per attribute group.
function computeProfile(mode: Mode, liked: number[], prefs: Preferences): ProfileGroup[] {
  const tally = (pick: (c: (typeof COURSES)[number]) => string): { value: string; share: number }[] => {
    const counts = new Map<string, number>()
    liked.forEach((id) => {
      const v = pick(courseById(id))
      counts.set(v, (counts.get(v) ?? 0) + 1)
    })
    const n = liked.length || 1
    return [...counts.entries()].map(([value, c]) => ({ value, share: c / n })).sort((a, b) => b.share - a.share)
  }

  if (mode === 'example') {
    return [
      { label: 'Field', items: tally((c) => c.field) },
      { label: 'Modality', items: tally((c) => c.modality) },
      { label: 'Difficulty', items: tally((c) => c.difficulty) },
    ]
  }
  const one = (v?: string): { value: string; share: number }[] =>
    v ? [{ value: v, share: 1 }] : [{ value: 'Any', share: 0 }]
  return [
    { label: 'Field', items: one(prefs.field) },
    { label: 'Modality', items: one(prefs.modality) },
    { label: 'Difficulty', items: one(prefs.difficulty) },
  ]
}

function TasteProfile({ groups }: { groups: ProfileGroup[] }) {
  return (
    <div className="profile-card">
      <h4>Your taste profile — what we compare each course against</h4>
      {groups.map((g) => (
        <div key={g.label} className="profile-grp">
          <span className="profile-grp-label">{g.label}</span>
          <div className="profile-grp-vals">
            {g.items.map((it) => (
              <span key={it.value} className="profile-pill">
                {it.value}
                {it.share > 0 && it.share < 1 && <span className="pct">{Math.round(it.share * 100)}%</span>}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function RecCard({ rec, rank }: { rec: ContentRec; rank: number }) {
  const { course, score, contrib } = rec
  const total = contrib.field + contrib.modality + contrib.difficulty || 1
  const parts = [
    { k: 'field', label: 'Field', v: contrib.field, color: 'var(--accent)' },
    { k: 'modality', label: 'Modality', v: contrib.modality, color: 'var(--good)' },
    { k: 'difficulty', label: 'Difficulty', v: contrib.difficulty, color: 'var(--warn)' },
  ].filter((p) => p.v > 0)

  return (
    <div className="reccard">
      <div className="recrank">{rank}</div>
      <div className="recmain">
        <div className="rechead">
          <span className="rectitle">{course.title}</span>
          <span className="recscore">{(score * 100).toFixed(0)}% match</span>
        </div>
        <CourseChips course={course} />
        <div className="scorebar" title={`Cosine similarity ${score.toFixed(3)}`}>
          <div className="scorebar-fill" style={{ width: `${score * 100}%` }} />
        </div>
        {parts.length > 0 && (
          <div className="contrib">
            <span className="contrib-label">why:</span>
            <div className="contrib-bar">
              {parts.map((p) => (
                <div
                  key={p.k}
                  className="contrib-seg"
                  style={{ width: `${(p.v / total) * 100}%`, background: p.color }}
                  title={`${p.label} contributes ${((p.v / total) * 100).toFixed(0)}%`}
                />
              ))}
            </div>
            <div className="contrib-keys">
              {parts.map((p) => (
                <span key={p.k} className="contrib-key">
                  <span className="sw" style={{ background: p.color }} /> {p.label}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="reason">
          {parts.length === 0 ? (
            'No attributes overlap with your taste.'
          ) : (
            <>
              Matches your taste on{' '}
              {[
                contrib.field > 0 && `field (${course.field})`,
                contrib.modality > 0 && `modality (${course.modality})`,
                contrib.difficulty > 0 && `difficulty (${course.difficulty})`,
              ]
                .filter(Boolean)
                .join(', ')}
              .
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ContentBased() {
  const [mode, setMode] = useState<Mode>('example')
  const [liked, setLiked] = useState<number[]>([1, 5]) // Python + SQL by default
  const [prefs, setPrefs] = useState<Preferences>({ field: 'Data Science' })
  const [weights, setWeights] = useState<Weights>(DEFAULT_WEIGHTS)

  const toggleLike = (id: number) =>
    setLiked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  const recs = useMemo(() => {
    const all = mode === 'example' ? recommendByExample(liked, weights) : recommendByPreferences(prefs, weights)
    return all.filter((r) => r.score > 0)
  }, [mode, liked, prefs, weights])

  const active =
    mode === 'example' ? liked.length > 0 : Boolean(prefs.field || prefs.modality || prefs.difficulty)

  const profile = useMemo(() => computeProfile(mode, liked, prefs), [mode, liked, prefs])

  return (
    <div className="grid">
      {/* ---------------- Config ---------------- */}
      <div>
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="tag" size={15} /> 1 · Your taste
            </span>
          </h2>
          <div className="body stack">
            <div className="segmented">
              <button className={`seg ${mode === 'example' ? 'on' : ''}`} onClick={() => setMode('example')}>
                By example
              </button>
              <button className={`seg ${mode === 'prefs' ? 'on' : ''}`} onClick={() => setMode('prefs')}>
                By preferences
              </button>
            </div>

            {mode === 'example' ? (
              <>
                <label className="field">Courses you already like — we average their features</label>
                <div className="chips">
                  {COURSES.map((c) => (
                    <span
                      key={c.id}
                      className={`chip ${liked.includes(c.id) ? 'on' : ''}`}
                      onClick={() => toggleLike(c.id)}
                    >
                      <span className="dot" style={{ color: FIELD_COLOR[c.field] }}>
                        ●
                      </span>
                      {c.title}
                    </span>
                  ))}
                </div>
                <div className="hint">{liked.length} selected — click to toggle</div>
              </>
            ) : (
              <>
                <label className="field">Preferred field</label>
                <select
                  value={prefs.field ?? ''}
                  onChange={(e) => setPrefs((p) => ({ ...p, field: (e.target.value || undefined) as Field | undefined }))}
                >
                  <option value="">Any field</option>
                  {FIELDS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <label className="field">Preferred modality</label>
                <select
                  value={prefs.modality ?? ''}
                  onChange={(e) => setPrefs((p) => ({ ...p, modality: (e.target.value || undefined) as Modality | undefined }))}
                >
                  <option value="">Any modality</option>
                  {MODALITIES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <label className="field">Preferred difficulty</label>
                <select
                  value={prefs.difficulty ?? ''}
                  onChange={(e) => setPrefs((p) => ({ ...p, difficulty: (e.target.value || undefined) as Difficulty | undefined }))}
                >
                  <option value="">Any difficulty</option>
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>

        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="sliders" size={15} /> 2 · Feature importance
            </span>
          </h2>
          <div className="body stack">
            {(['field', 'modality', 'difficulty'] as const).map((k) => (
              <div key={k}>
                <div className="spread">
                  <label className="field" style={{ margin: 0, textTransform: 'capitalize' }}>
                    {k}
                  </label>
                  <span className="hint">{weights[k].toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={weights[k]}
                  onChange={(e) => setWeights((w) => ({ ...w, [k]: Number(e.target.value) }))}
                />
              </div>
            ))}
            <div className="notice">
              <b>How it works.</b> Each course becomes a one-hot vector over its field, modality and
              difficulty. Your taste is the average of those vectors; courses are ranked by{' '}
              <b>cosine similarity</b> to it. Weights scale each attribute group before comparing.
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- Results ---------------- */}
      <div className="panel">
        <h2>
          <span className="htitle">
            <Icon name="star" size={15} /> Recommended for you
          </span>
          <span className="hint">ranked by similarity</span>
        </h2>
        <div className="body">
          {!active ? (
            <div className="empty">Pick a course you like (or set a preference) to see recommendations.</div>
          ) : recs.length === 0 ? (
            <div className="empty">No matching courses — try lowering a weight or broadening your taste.</div>
          ) : (
            <div className="stack">
              <TasteProfile groups={profile} />
              {recs.map((r, i) => (
                <RecCard key={r.course.id} rec={r} rank={i + 1} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
