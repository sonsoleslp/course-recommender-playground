# Course Recommender Playground

An interactive, client-side teaching demo of how recommender systems work, using
**course recommendation** as the running example. Six strategies operate over one
shared, editable ratings matrix so you can watch them agree, disagree, and fail in
different ways.

Everything runs in the browser — there is no backend and no data leaves your machine.

## The six strategies

| Tab | Idea | Similarity signal |
|-----|------|-------------------|
| **Content-based** | Recommend by a course's *characteristics* (field, modality, difficulty) | Course metadata |
| **Collaborative** (user–user) | Recommend what *people like you* rated highly | Learner-vs-learner ratings |
| **Item–item** | Recommend courses *similar to ones you rated* | Course-vs-course rating patterns |
| **Matrix factorization** | Learn latent factors so `rating ≈ learner · course`, plotted in 2-D | Learned embeddings (SGD) |
| **Hybrid** | Blend content + collaborative with a mixing weight α | Both |
| **Cold start** | Show why a brand-new learner needs content-based first | — |

Highlights for teaching:

- **Cosine vs. Pearson** similarity, with a worked example of why raw cosine on a
  single shared rating is misleading (it is always 1).
- **Significance weighting** and a minimum-overlap rule to stop thin overlaps from
  faking strong matches.
- Every recommendation is **explained** — contribution bars, plain-language reasons,
  and an expandable view of the actual arithmetic.
- A live **latent-factor plot** for matrix factorization, with a training-error curve.

## Getting started

```bash
npm install
npm run dev      # http://localhost:5174
```

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build the static site into `docs/` |
| `npm run preview` | Preview the production build |
| `npm test` | Run the algorithm unit tests (`test/recommend.test.ts`) |

## Where the interesting code lives

- `src/lib/recommend.ts` — all recommendation algorithms, as pure functions.
- `src/lib/data.ts` — the course catalog and seed ratings.
- `src/components/` — one component per tab, plus a shared editable ratings matrix.
- `test/recommend.test.ts` — thorough unit tests for every algorithm.

## Deployment

`npm run build` emits a self-contained static site to `docs/`, ready to serve from
GitHub Pages (Settings → Pages → *Deploy from branch* → `main` / `docs`).

## Tech

React 18 + TypeScript + Vite. No runtime dependencies beyond React.
