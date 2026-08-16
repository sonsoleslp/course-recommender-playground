import { useMemo, useState } from 'react'
import {
  COURSES,
  DIFFICULTIES,
  FIELDS,
  FIELD_COLOR,
  MODALITIES,
  type Difficulty,
  type Field,
  type Modality,
  type Rating,
} from '../lib/data'
import {
  DEFAULT_SIM_CONFIG,
  DEFAULT_WEIGHTS,
  neighborSimilarities,
  recommendByPreferences,
  recommendCollaborative,
  type Preferences,
} from '../lib/recommend'
import { Icon } from './Icon'
import { RatingCell, type MatrixState } from './RatingsMatrix'

function MiniCard({
  rank,
  title,
  field,
  meta,
  score,
  scoreLabel,
}: {
  rank: number
  title: string
  field: Field
  meta: string
  score: number // 0..1
  scoreLabel: string
}) {
  return (
    <div className="reccard">
      <div className="recrank">{rank}</div>
      <div className="recmain">
        <div className="rechead">
          <span className="rectitle">{title}</span>
          <span className="recscore">{scoreLabel}</span>
        </div>
        <div className="tagrow">
          <span className="tag field" style={{ '--fc': FIELD_COLOR[field] } as React.CSSProperties}>
            {field}
          </span>
          <span className="tag">{meta}</span>
        </div>
        <div className="scorebar">
          <div className="scorebar-fill" style={{ width: `${score * 100}%` }} />
        </div>
      </div>
    </div>
  )
}

export default function ColdStart({ personas }: MatrixState) {
  // A brand-new learner: no history at all.
  const [newYou, setNewYou] = useState<Rating[]>(() => COURSES.map(() => null))
  const [prefs, setPrefs] = useState<Preferences>({ field: 'Data Science', difficulty: 'Beginner' })

  const setAt = (j: number, r: Rating) => setNewYou((cur) => cur.map((v, i) => (i === j ? r : v)))
  const clearRatings = () => setNewYou(COURSES.map(() => null))

  const contentRecs = useMemo(
    () => recommendByPreferences(prefs, DEFAULT_WEIGHTS).filter((r) => r.score > 0).slice(0, 4),
    [prefs],
  )
  const collabRecs = useMemo(
    () => recommendCollaborative(newYou, personas, DEFAULT_SIM_CONFIG).slice(0, 4),
    [newYou, personas],
  )
  const neighbours = useMemo(
    () => neighborSimilarities(newYou, personas, DEFAULT_SIM_CONFIG).filter((s) => s.defined && s.sim > 0),
    [newYou, personas],
  )

  const ratedCount = newYou.filter((r) => r != null).length
  const collabReady = collabRecs.length > 0

  return (
    <div className="stack">
      <div className="panel">
        <h2>
          <span className="htitle">
            <Icon name="users" size={15} /> The cold-start problem
          </span>
          <button className="small ghost" onClick={clearRatings}>
            Reset to new learner
          </button>
        </h2>
        <div className="body">
          <div className="notice">
            You've just signed up and rated <b>{ratedCount}</b> course{ratedCount === 1 ? '' : 's'}.
            Collaborative filtering has no history to work from — but a content-based approach can make
            useful recommendations from your stated interests on day one. Rate a few courses on the
            right and watch collaborative filtering “wake up”.
          </div>
        </div>
      </div>

      <div className="two-col">
        {/* ---------------- Day one: content-based ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="tag" size={15} /> Day one · content-based
            </span>
            <span className="badge safe">works immediately</span>
          </h2>
          <div className="body stack">
            <div className="row">
              <div>
                <label className="field">Interested in</label>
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
              </div>
              <div>
                <label className="field">Modality</label>
                <select
                  value={prefs.modality ?? ''}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, modality: (e.target.value || undefined) as Modality | undefined }))
                  }
                >
                  <option value="">Any</option>
                  {MODALITIES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field">Level</label>
                <select
                  value={prefs.difficulty ?? ''}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, difficulty: (e.target.value || undefined) as Difficulty | undefined }))
                  }
                >
                  <option value="">Any</option>
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {contentRecs.length === 0 ? (
              <div className="empty">Pick an interest above.</div>
            ) : (
              contentRecs.map((r, i) => (
                <MiniCard
                  key={r.course.id}
                  rank={i + 1}
                  title={r.course.title}
                  field={r.course.field}
                  meta={`${r.course.modality} · ${r.course.difficulty}`}
                  score={r.score}
                  scoreLabel={`${(r.score * 100).toFixed(0)}% match`}
                />
              ))
            )}
          </div>
        </div>

        {/* ---------------- As you rate: collaborative ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="star" size={15} /> As you rate · collaborative
            </span>
            <span className={`badge ${collabReady ? 'safe' : ''}`}>
              {collabReady ? 'active' : 'needs history'}
            </span>
          </h2>
          <div className="body stack">
            <label className="field">Rate a few courses you've already taken</label>
            <div className="coldrate">
              {COURSES.map((c, j) => (
                <div key={c.id} className="coldrate-row">
                  <span className="dot" style={{ color: FIELD_COLOR[c.field] }}>
                    ●
                  </span>
                  <span className="coldrate-title">{c.title}</span>
                  <RatingCell value={newYou[j]} you onChange={(v) => setAt(j, v)} />
                </div>
              ))}
            </div>

            <div className="hint">
              {ratedCount} rated · {neighbours.length} similar neighbour{neighbours.length === 1 ? '' : 's'} found
            </div>

            {!collabReady ? (
              <div className="empty">
                {ratedCount < DEFAULT_SIM_CONFIG.minCommon
                  ? `Not enough history. Rate at least ${DEFAULT_SIM_CONFIG.minCommon} courses that others have also taken.`
                  : 'No similar learners yet — try rating courses the personas have taken too.'}
              </div>
            ) : (
              collabRecs.map((r, i) => (
                <MiniCard
                  key={r.course.id}
                  rank={i + 1}
                  title={r.course.title}
                  field={r.course.field}
                  meta={`${r.course.modality} · ${r.course.difficulty}`}
                  score={r.predicted / 10}
                  scoreLabel={`${r.predicted.toFixed(1)}/10`}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
