import type { Dispatch, SetStateAction } from 'react'
import { COURSES, DEFAULT_YOU, FIELD_COLOR, PERSONAS, YOU_NAME, type Persona, type Rating } from '../lib/data'

// Shared editable ratings matrix used by every collaborative-family tab, so
// edits in one place drive the same data everywhere.

export interface MatrixState {
  you: Rating[]
  setYou: Dispatch<SetStateAction<Rating[]>>
  personas: Persona[]
  setPersonas: Dispatch<SetStateAction<Persona[]>>
}

// Parse a raw input string into a valid 1..10 rating, or null when empty/invalid.
export function parseRating(raw: string): Rating {
  if (raw.trim() === '') return null
  const n = Math.round(Number(raw))
  if (!Number.isFinite(n)) return null
  return Math.max(1, Math.min(10, n))
}

export function RatingCell({
  value,
  onChange,
  you,
}: {
  value: Rating
  onChange: (r: Rating) => void
  you?: boolean
}) {
  return (
    <input
      className={`ratecell ${you ? 'you' : ''} ${value != null ? 'filled' : ''}`}
      type="number"
      min={1}
      max={10}
      value={value ?? ''}
      placeholder="–"
      onChange={(e) => onChange(parseRating(e.target.value))}
    />
  )
}

export function clonePersonas(): Persona[] {
  return PERSONAS.map((p) => ({ ...p, ratings: [...p.ratings] }))
}

export default function RatingsMatrix({ you, setYou, personas, setPersonas }: MatrixState) {
  const setYouAt = (j: number, r: Rating) => setYou((cur) => cur.map((v, i) => (i === j ? r : v)))

  const setPersonaAt = (pi: number, j: number, r: Rating) =>
    setPersonas((cur) =>
      cur.map((p, i) => (i === pi ? { ...p, ratings: p.ratings.map((v, k) => (k === j ? r : v)) } : p)),
    )

  const reset = () => {
    setYou([...DEFAULT_YOU])
    setPersonas(clonePersonas())
  }

  return (
    <>
      <div className="matrix-toolbar">
        <span className="hint">Set scores 1–10; leave a cell blank for “not taken”.</span>
        <button className="small ghost" onClick={reset}>
          Reset data
        </button>
      </div>
      <div className="matrix-wrap">
        <table className="matrix">
          <thead>
            <tr>
              <th className="rowhead">Learner</th>
              {COURSES.map((c) => (
                <th
                  key={c.id}
                  className="coursehead"
                  title={`${c.title} — ${c.field} · ${c.modality} · ${c.difficulty}`}
                >
                  <span className="coursehead-inner">
                    <span className="dot" style={{ color: FIELD_COLOR[c.field] }}>
                      ●
                    </span>
                    <span className="coursehead-title">{c.title}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="yourow">
              <td className="rowhead">
                <b>{YOU_NAME}</b>
                <span className="rowhead-sub">the active learner</span>
              </td>
              {you.map((r, j) => (
                <td key={j}>
                  <RatingCell value={r} you onChange={(v) => setYouAt(j, v)} />
                </td>
              ))}
            </tr>
            {personas.map((p, pi) => (
              <tr key={p.name}>
                <td className="rowhead">
                  {p.name}
                  <span className="rowhead-sub">{p.blurb}</span>
                </td>
                {p.ratings.map((r, j) => (
                  <td key={j}>
                    <RatingCell value={r} onChange={(v) => setPersonaAt(pi, j, v)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
