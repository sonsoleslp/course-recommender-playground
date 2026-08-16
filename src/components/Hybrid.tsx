import { useMemo, useState } from 'react'
import { COURSES, FIELD_COLOR } from '../lib/data'
import { DEFAULT_SIM_CONFIG, recommendHybrid, type HybridRec } from '../lib/recommend'
import { Icon } from './Icon'
import RatingsMatrix, { type MatrixState } from './RatingsMatrix'

function Bar({ label, value, color, faded }: { label: string; value: number; color: string; faded?: boolean }) {
  return (
    <div className="mixrow" style={{ opacity: faded ? 0.5 : 1 }}>
      <span className="mixrow-label">{label}</span>
      <div className="scorebar">
        <div className="scorebar-fill" style={{ width: `${value * 100}%`, background: color }} />
      </div>
      <span className="mixrow-val">{(value * 100).toFixed(0)}</span>
    </div>
  )
}

function HybridCard({ rec, rank, alpha }: { rec: HybridRec; rank: number; alpha: number }) {
  const { course, content, collab, hasCollab, score } = rec
  return (
    <div className="reccard">
      <div className="recrank">{rank}</div>
      <div className="recmain">
        <div className="rechead">
          <span className="rectitle">{course.title}</span>
          <span className="recscore">{(score * 100).toFixed(0)} blended</span>
        </div>
        <div className="tagrow">
          <span className="tag field" style={{ '--fc': FIELD_COLOR[course.field] } as React.CSSProperties}>
            {course.field}
          </span>
          <span className="tag">{course.modality}</span>
          <span className="tag">{course.difficulty}</span>
        </div>
        <Bar label="Content" value={content} color="var(--warn)" />
        <Bar label="Collab" value={collab} color="var(--accent)" faded={!hasCollab} />
        <Bar label="Blend" value={score} color="var(--good)" />
        <div className="reason">
          {(alpha * 100).toFixed(0)}% collaborative + {((1 - alpha) * 100).toFixed(0)}% content ={' '}
          <b>{(score * 100).toFixed(0)}</b>.
          {!hasCollab && ' No collaborative signal yet, so this rests on content alone.'}
        </div>
      </div>
    </div>
  )
}

export default function Hybrid(matrix: MatrixState) {
  const { you, personas } = matrix
  const [alpha, setAlpha] = useState(0.5)

  const recs = useMemo(
    () => recommendHybrid(you, personas, alpha, DEFAULT_SIM_CONFIG),
    [you, personas, alpha],
  )
  const likedCount = COURSES.filter((_, i) => you[i] != null && (you[i] as number) >= 7).length

  return (
    <div className="stack">
      <div className="panel">
        <h2>
          <span className="htitle">
            <Icon name="sliders" size={15} /> Blend the two strategies
          </span>
        </h2>
        <div className="body stack">
          <details className="datapanel">
            <summary>Show / edit the shared ratings matrix</summary>
            <RatingsMatrix {...matrix} />
          </details>

          <div className="mixhead">
            <span className="mixhead-end">
              <b>Content-based</b>
              <span className="hint">course features</span>
            </span>
            <span className="mixhead-alpha">α = {alpha.toFixed(2)}</span>
            <span className="mixhead-end right">
              <b>Collaborative</b>
              <span className="hint">people like you</span>
            </span>
          </div>
          <input type="range" min={0} max={1} step={0.05} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} />

          <div className="notice">
            <b>How it works.</b> Each course gets a content score (cosine to your taste, built from the{' '}
            {likedCount} course{likedCount === 1 ? '' : 's'} you rated ≥ 7) and a collaborative score
            (your predicted rating from similar learners). The final score is{' '}
            <b>α · collaborative + (1 − α) · content</b>. Slide to <b>α = 0</b> for pure content — which
            still works when nobody resembles you — and to <b>α = 1</b> for pure collaborative.
          </div>
        </div>
      </div>

      <div className="panel">
        <h2>
          <span className="htitle">
            <Icon name="star" size={15} /> Recommended for you
          </span>
          <span className="hint">ranked by blended score</span>
        </h2>
        <div className="body">
          {recs.length === 0 ? (
            <div className="empty">Rate a few courses (≥ 7 marks a favourite) to get started.</div>
          ) : (
            <div className="stack">
              {recs.map((r, i) => (
                <HybridCard key={r.course.id} rec={r} rank={i + 1} alpha={alpha} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
