import { useMemo, useState } from 'react'
import { COURSES, FIELD_COLOR } from '../lib/data'
import {
  DEFAULT_SIM_CONFIG,
  neighborSimilarities,
  recommendCollaborative,
  type CollabRec,
  type SimConfig,
} from '../lib/recommend'
import { Icon } from './Icon'
import RatingsMatrix, { type MatrixState } from './RatingsMatrix'

function SimBar({ sim }: { sim: number }) {
  // Map −1..1 → a diverging bar around a centre line.
  const pct = Math.min(100, Math.abs(sim) * 100)
  const pos = sim >= 0
  return (
    <div className="simbar">
      <div className="simbar-mid" />
      <div
        className={`simbar-fill ${pos ? 'pos' : 'neg'}`}
        style={{
          width: `${pct / 2}%`,
          left: pos ? '50%' : undefined,
          right: pos ? undefined : '50%',
        }}
      />
    </div>
  )
}

function CollabCard({ rec, rank }: { rec: CollabRec; rank: number }) {
  const { course, predicted, contributors, metric, baseline, numerator, denominator } = rec
  const top = contributors[0]
  const nb = contributors.length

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
          <span className="contrib-label">from:</span>
          <div className="contrib-keys">
            {contributors.map((c) => (
              <span key={c.index} className="contrib-key" title={`similarity ${c.sim.toFixed(2)}`}>
                {c.name} <b>{c.rating}</b>
                <span className="tag mini">×{c.sim.toFixed(2)}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="reason">
          {nb === 1 ? (
            <>
              Your neighbour <b>{top.name}</b> (similarity {top.sim.toFixed(2)}) rated this{' '}
              <b>{top.rating}/10</b> — the only similar learner who took it.
            </>
          ) : (
            <>
              <b>{top.name}</b> is the biggest influence: your closest match here (similarity{' '}
              {top.sim.toFixed(2)}) gave it <b>{top.rating}/10</b>. Blending {nb} similar neighbours
              gives a predicted <b>{predicted.toFixed(1)}/10</b>.
            </>
          )}
        </div>

        <details className="explain">
          <summary>Show the calculation</summary>
          <div className="calc">
            {metric === 'pearson' ? (
              <>
                <div className="calc-row">
                  prediction = your avg ({baseline.toFixed(1)}) + Σ simᵢ·(ratingᵢ − their avg) ÷ Σ|simᵢ|
                </div>
                <div className="calc-row">
                  = {baseline.toFixed(1)} + [
                  {contributors
                    .map((c) => `${c.sim.toFixed(2)}·(${c.rating}−${(c.rating - c.weighted / c.sim).toFixed(1)})`)
                    .join(' + ')}
                  ] ÷ {denominator.toFixed(2)}
                </div>
                <div className="calc-row">
                  = {baseline.toFixed(1)} + {numerator.toFixed(2)} ÷ {denominator.toFixed(2)} ={' '}
                  <span className="res">{predicted.toFixed(2)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="calc-row">prediction = Σ simᵢ·ratingᵢ ÷ Σ simᵢ</div>
                <div className="calc-row">
                  = [{contributors.map((c) => `${c.sim.toFixed(2)}·${c.rating}`).join(' + ')}] ÷{' '}
                  {denominator.toFixed(2)}
                </div>
                <div className="calc-row">
                  = {numerator.toFixed(2)} ÷ {denominator.toFixed(2)} ={' '}
                  <span className="res">{predicted.toFixed(2)}</span>
                </div>
              </>
            )}
          </div>
        </details>
      </div>
    </div>
  )
}

export default function Collaborative(matrix: MatrixState) {
  const { you, personas } = matrix
  const [cfg, setCfg] = useState<SimConfig>(DEFAULT_SIM_CONFIG)

  const sims = useMemo(() => neighborSimilarities(you, personas, cfg), [you, personas, cfg])
  const recs = useMemo(() => recommendCollaborative(you, personas, cfg), [you, personas, cfg])

  const youCount = you.filter((r) => r != null).length

  return (
    <div className="stack">
      <div className="panel">
        <h2>
          <span className="htitle">
            <Icon name="layers" size={15} /> 1 · Ratings matrix
          </span>
        </h2>
        <div className="body">
          <RatingsMatrix {...matrix} />
          <div className="hint" style={{ marginTop: 10 }}>
            You have rated {youCount} of {COURSES.length} courses. Recommendations are drawn from the
            other {COURSES.length - youCount}.
          </div>
        </div>
      </div>

      <div className="two-col">
        {/* ---------------- Similarity ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="users" size={15} /> 2 · Who is most like you?
            </span>
            <div className="segmented" style={{ flex: 'none' }}>
              <button
                className={`seg ${cfg.metric === 'cosine' ? 'on' : ''}`}
                onClick={() => setCfg((c) => ({ ...c, metric: 'cosine' }))}
              >
                Cosine
              </button>
              <button
                className={`seg ${cfg.metric === 'pearson' ? 'on' : ''}`}
                onClick={() => setCfg((c) => ({ ...c, metric: 'pearson' }))}
              >
                Pearson
              </button>
            </div>
          </h2>
          <div className="body stack">
            <label className="check">
              <input
                type="checkbox"
                checked={cfg.significance}
                onChange={(e) => setCfg((c) => ({ ...c, significance: e.target.checked }))}
              />
              <span>
                Significance weighting{' '}
                <span className="hint">— trust neighbours less when they share few courses</span>
              </span>
            </label>
            {sims.map((s) => (
              <div key={s.index} className={`simrow ${!s.defined ? 'muted' : ''}`}>
                <div className="simrow-head">
                  <span className="simrow-name">
                    {s.name} <span className="hint">· {s.blurb}</span>
                  </span>
                  <span className="simrow-val">{s.defined ? s.sim.toFixed(2) : 'n/a'}</span>
                </div>
                <SimBar sim={s.defined ? s.sim : 0} />
                <span className="hint">
                  {s.coRated} {s.coRated === 1 ? 'course' : 'courses'} in common
                  {!s.defined && s.coRated > 0 && ' — too few to trust'}
                  {s.defined && cfg.significance && s.rawSim !== s.sim && (
                    <> · raw {s.rawSim.toFixed(2)}, down-weighted to {s.sim.toFixed(2)}</>
                  )}
                </span>
              </div>
            ))}
            <div className="notice">
              <b>How it works.</b> Similarity uses only courses you and a neighbour <i>both</i> rated.{' '}
              <b>Cosine</b> compares the rating vectors directly — but on all-positive ratings it
              looks uniformly high, and with a single shared course it is <i>always</i> 1.{' '}
              <b>Pearson</b> subtracts each person's average first, so opposite opinions (you 9, them
              1) show up as <i>dis</i>agreement. <b>Significance weighting</b> and a 2-course minimum
              stop a thin overlap from faking a strong match.
            </div>
          </div>
        </div>

        {/* ---------------- Recommendations ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="star" size={15} /> 3 · Recommended for you
            </span>
            <span className="hint">predicted rating</span>
          </h2>
          <div className="body">
            {recs.length === 0 ? (
              <div className="empty">
                No predictions yet — rate a few courses so we can find similar neighbours.
              </div>
            ) : (
              <div className="stack">
                {recs.map((r, i) => (
                  <CollabCard key={r.course.id} rec={r} rank={i + 1} />
                ))}
                <div className="notice">
                  A prediction is the <b>similarity-weighted average</b> of what your most-similar
                  neighbours gave that course. Only positively-similar neighbours who took the course
                  contribute.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
