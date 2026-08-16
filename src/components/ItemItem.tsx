import { useMemo, useState } from 'react'
import { COURSES, FIELD_COLOR } from '../lib/data'
import { recommendItemItem, similarCourses, type ItemItemRec } from '../lib/recommend'
import { Icon } from './Icon'
import RatingsMatrix, { type MatrixState } from './RatingsMatrix'

function ItemCard({ rec, rank }: { rec: ItemItemRec; rank: number }) {
  const { course, predicted, basis } = rec
  const top = basis[0]
  return (
    <div className="reccard">
      <div className="recrank">{rank}</div>
      <div className="recmain">
        <div className="rechead">
          <span className="rectitle">{course.title}</span>
          <span className="recscore">{predicted.toFixed(1)}/10 predicted</span>
        </div>
        <div className="tagrow">
          <span className="tag field" style={{ '--fc': FIELD_COLOR[course.field] } as React.CSSProperties}>
            {course.field}
          </span>
          <span className="tag">{course.modality}</span>
          <span className="tag">{course.difficulty}</span>
        </div>
        <div className="scorebar">
          <div className="scorebar-fill" style={{ width: `${(predicted / 10) * 100}%` }} />
        </div>
        <div className="contrib">
          <span className="contrib-label">like:</span>
          <div className="contrib-keys">
            {basis.map((b) => (
              <span key={b.course.id} className="contrib-key" title={`course similarity ${b.sim.toFixed(2)}`}>
                {b.course.title} <b>{b.yourRating}</b>
                <span className="tag mini">×{b.sim.toFixed(2)}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="reason">
          Recommended because you rated <b>{top.course.title}</b> ({top.yourRating}/10), and it is the
          most similar course to <b>{course.title}</b> (similarity {top.sim.toFixed(2)}).
        </div>
      </div>
    </div>
  )
}

export default function ItemItem(matrix: MatrixState) {
  const { you, personas } = matrix
  const [adjusted, setAdjusted] = useState(true)
  const [focus, setFocus] = useState(1) // course index for the "similar courses" explorer

  const recs = useMemo(() => recommendItemItem(you, personas, adjusted), [you, personas, adjusted])
  const similar = useMemo(
    () => similarCourses(you, personas, focus, adjusted),
    [you, personas, focus, adjusted],
  )

  return (
    <div className="stack">
      <div className="panel">
        <h2>
          <span className="htitle">
            <Icon name="layers" size={15} /> Ratings data
          </span>
        </h2>
        <div className="body">
          <details className="datapanel">
            <summary>Show / edit the shared ratings matrix</summary>
            <RatingsMatrix {...matrix} />
          </details>
          <label className="check" style={{ marginTop: 12 }}>
            <input type="checkbox" checked={adjusted} onChange={(e) => setAdjusted(e.target.checked)} />
            <span>
              Adjusted cosine{' '}
              <span className="hint">— subtract each learner's average before comparing courses</span>
            </span>
          </label>
        </div>
      </div>

      <div className="two-col">
        {/* ---------------- Similar courses explorer ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="target" size={15} /> Courses similar to…
            </span>
          </h2>
          <div className="body stack">
            <select value={focus} onChange={(e) => setFocus(Number(e.target.value))}>
              {COURSES.map((c, i) => (
                <option key={c.id} value={i}>
                  {c.title}
                </option>
              ))}
            </select>
            {similar.map((s) => (
              <div key={s.course.id} className={`simrow ${s.sim <= 0 ? 'muted' : ''}`}>
                <div className="simrow-head">
                  <span className="simrow-name">{s.course.title}</span>
                  <span className="simrow-val">{s.sim.toFixed(2)}</span>
                </div>
                <div className="scorebar">
                  <div
                    className="scorebar-fill"
                    style={{ width: `${Math.max(0, s.sim) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="notice">
              <b>How it works.</b> Two courses are similar when the crowd tends to rate them alike.
              Similarity is computed down the <i>columns</i> of the matrix (over learners who rated
              both), not across learners.
            </div>
          </div>
        </div>

        {/* ---------------- Recommendations ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="star" size={15} /> Recommended for you
            </span>
            <span className="hint">predicted rating</span>
          </h2>
          <div className="body">
            {recs.length === 0 ? (
              <div className="empty">
                Rate a course or two — item–item needs your ratings to find similar courses.
              </div>
            ) : (
              <div className="stack">
                {recs.map((r, i) => (
                  <ItemCard key={r.course.id} rec={r} rank={i + 1} />
                ))}
                <div className="notice">
                  Your predicted score for a new course is the <b>similarity-weighted average of your
                  own ratings</b> on the courses most like it — so it works even for a learner no one
                  else resembles.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
