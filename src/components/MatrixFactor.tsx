import { useMemo, useState } from 'react'
import { COURSES, FIELD_COLOR } from '../lib/data'
import { DEFAULT_MF_CONFIG, trainMF, type MFResult } from '../lib/recommend'
import { Icon } from './Icon'
import RatingsMatrix, { type MatrixState } from './RatingsMatrix'

const W = 440
const H = 340
const PAD = 30

function LatentPlot({ mf, recIds }: { mf: MFResult; recIds: Set<number> }) {
  const xs = [...mf.userVecs.map((v) => v[0]), ...mf.itemVecs.map((v) => v[0])]
  const ys = [...mf.userVecs.map((v) => v[1]), ...mf.itemVecs.map((v) => v[1])]
  const pad = (arr: number[]) => {
    const lo = Math.min(...arr)
    const hi = Math.max(...arr)
    const d = hi - lo || 1
    return [lo - d * 0.12, hi + d * 0.12] as const
  }
  const [minX, maxX] = pad(xs)
  const [minY, maxY] = pad(ys)
  const sx = (x: number) => PAD + ((x - minX) / (maxX - minX)) * (W - 2 * PAD)
  const sy = (y: number) => H - PAD - ((y - minY) / (maxY - minY)) * (H - 2 * PAD)

  return (
    <svg className="latent" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Latent factor space">
      {/* zero axes */}
      {minX < 0 && maxX > 0 && <line x1={sx(0)} y1={PAD} x2={sx(0)} y2={H - PAD} className="axisline" />}
      {minY < 0 && maxY > 0 && <line x1={PAD} y1={sy(0)} x2={W - PAD} y2={sy(0)} className="axisline" />}
      <text x={W - PAD} y={sy(0) - 6} className="axislbl" textAnchor="end">
        latent factor 1 →
      </text>
      <text x={sx(0) + 6} y={PAD + 4} className="axislbl">
        ↑ latent factor 2
      </text>

      {/* courses */}
      {mf.itemVecs.map((v, i) => {
        const rec = recIds.has(COURSES[i].id)
        return (
          <g key={`c${i}`}>
            <rect
              x={sx(v[0]) - 4}
              y={sy(v[1]) - 4}
              width={8}
              height={8}
              className={`pt-item ${rec ? 'rec' : ''}`}
              style={{ fill: FIELD_COLOR[COURSES[i].field] }}
            />
            <text x={sx(v[0]) + 7} y={sy(v[1]) + 3} className={`ptlbl ${rec ? 'rec' : ''}`}>
              {COURSES[i].title}
            </text>
          </g>
        )
      })}

      {/* learners */}
      {mf.userVecs.map((v, u) => {
        const you = u === 0
        return (
          <g key={`u${u}`}>
            <circle cx={sx(v[0])} cy={sy(v[1])} r={you ? 6 : 4} className={`pt-user ${you ? 'you' : ''}`} />
            <text x={sx(v[0]) + 7} y={sy(v[1]) - 6} className={`ptlbl user ${you ? 'you' : ''}`}>
              {mf.userNames[u]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function Sparkline({ data }: { data: number[] }) {
  if (data.length < 2) return null
  const w = 180
  const h = 34
  const lo = Math.min(...data)
  const hi = Math.max(...data)
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w
      const y = h - ((v - lo) / (hi - lo || 1)) * h
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <polyline points={pts} />
    </svg>
  )
}

export default function MatrixFactor(matrix: MatrixState) {
  const { you, personas } = matrix
  const [epochs, setEpochs] = useState(DEFAULT_MF_CONFIG.epochs)
  const [seed, setSeed] = useState(DEFAULT_MF_CONFIG.seed)

  const mf = useMemo(
    () => trainMF(you, personas, { ...DEFAULT_MF_CONFIG, epochs, seed }),
    [you, personas, epochs, seed],
  )

  const topRecIds = useMemo(() => new Set(mf.recommendations.slice(0, 3).map((r) => r.course.id)), [mf])
  const finalRmse = mf.rmseHistory[mf.rmseHistory.length - 1] ?? 0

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
        </div>
      </div>

      <div className="two-col">
        {/* ---------------- Latent space ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="target" size={15} /> Latent factor space
            </span>
            <span className="hint">2 learned dimensions</span>
          </h2>
          <div className="body stack">
            <LatentPlot mf={mf} recIds={topRecIds} />
            <div className="legend">
              <span>
                <span className="sw" style={{ background: 'var(--accent)', borderRadius: '50%' }} /> learners
              </span>
              <span>
                <span className="sw" style={{ background: 'var(--warn)' }} /> courses
              </span>
              <span>
                <span className="sw" style={{ background: 'var(--good)' }} /> recommended for you
              </span>
            </div>

            <div>
              <div className="spread">
                <label className="field" style={{ margin: 0 }}>
                  Training epochs
                </label>
                <span className="hint">{epochs}</span>
              </div>
              <input
                type="range"
                min={5}
                max={400}
                step={5}
                value={epochs}
                onChange={(e) => setEpochs(Number(e.target.value))}
              />
            </div>
            <div className="spread">
              <span className="hint">
                Reconstruction error (RMSE): <b style={{ color: 'var(--text)' }}>{finalRmse.toFixed(3)}</b>
                <Sparkline data={mf.rmseHistory} />
              </span>
              <button className="small ghost" onClick={() => setSeed((s) => s + 1)}>
                Re-initialize
              </button>
            </div>

            <div className="notice">
              <b>How it works.</b> SGD learns a 2-D vector for every learner and every course so that{' '}
              <b>rating ≈ learner · course</b>. Learners land near the courses they'd score highly, and
              courses that attract the same learners cluster together — the factors are discovered from
              the data, not defined by us. Re-initializing shows the model can settle into a different
              but equally valid layout.
            </div>
          </div>
        </div>

        {/* ---------------- Recommendations ---------------- */}
        <div className="panel">
          <h2>
            <span className="htitle">
              <Icon name="star" size={15} /> Recommended for you
            </span>
            <span className="hint">reconstructed rating</span>
          </h2>
          <div className="body">
            {mf.recommendations.length === 0 ? (
              <div className="empty">You've rated everything — nothing left to predict.</div>
            ) : (
              <div className="stack">
                {mf.recommendations.map((r, i) => (
                  <div key={r.course.id} className="reccard">
                    <div className="recrank">{i + 1}</div>
                    <div className="recmain">
                      <div className="rechead">
                        <span className="rectitle">{r.course.title}</span>
                        <span className="recscore">{r.predicted.toFixed(1)}/10 predicted</span>
                      </div>
                      <div className="tagrow">
                        <span
                          className="tag field"
                          style={{ '--fc': FIELD_COLOR[r.course.field] } as React.CSSProperties}
                        >
                          {r.course.field}
                        </span>
                        <span className="tag">{r.course.modality}</span>
                        <span className="tag">{r.course.difficulty}</span>
                      </div>
                      <div className="scorebar">
                        <div className="scorebar-fill" style={{ width: `${(r.predicted / 10) * 100}%` }} />
                      </div>
                      <div className="reason">
                        Sits close to <b>You</b> in the latent space, so the dot product of your vectors
                        reconstructs a high rating.
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
