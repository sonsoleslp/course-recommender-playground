// ---------------------------------------------------------------------------
// The course catalog + the seed rating matrix. Everything the two recommenders
// operate on lives here so the algorithms in recommend.ts stay pure functions.
// ---------------------------------------------------------------------------

export type Field =
  | 'Computer Science'
  | 'Data Science'
  | 'Design'
  | 'Business'
  | 'Mathematics'

export type Modality = 'Online' | 'In-person' | 'Hybrid'

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced'

export interface Course {
  id: number
  title: string
  field: Field
  modality: Modality
  difficulty: Difficulty
  blurb: string
}

export const FIELDS: Field[] = [
  'Computer Science',
  'Data Science',
  'Design',
  'Business',
  'Mathematics',
]

export const MODALITIES: Modality[] = ['Online', 'In-person', 'Hybrid']

export const DIFFICULTIES: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced']

// A short colour hint per field, used for chips/dots in the UI.
export const FIELD_COLOR: Record<Field, string> = {
  'Computer Science': '#7c8cff',
  'Data Science': '#34d399',
  Design: '#f0a35e',
  Business: '#fbbf24',
  Mathematics: '#c084fc',
}

export const COURSES: Course[] = [
  { id: 1, title: 'Intro to Python', field: 'Computer Science', modality: 'Online', difficulty: 'Beginner', blurb: 'Programming basics with Python.' },
  { id: 2, title: 'Machine Learning', field: 'Data Science', modality: 'Online', difficulty: 'Intermediate', blurb: 'Supervised & unsupervised models.' },
  { id: 3, title: 'Deep Learning', field: 'Data Science', modality: 'Hybrid', difficulty: 'Advanced', blurb: 'Neural nets, CNNs, transformers.' },
  { id: 4, title: 'Web Development', field: 'Computer Science', modality: 'Online', difficulty: 'Beginner', blurb: 'HTML, CSS, JavaScript & React.' },
  { id: 5, title: 'Databases & SQL', field: 'Computer Science', modality: 'Hybrid', difficulty: 'Intermediate', blurb: 'Relational modelling and queries.' },
  { id: 6, title: 'Statistics', field: 'Data Science', modality: 'In-person', difficulty: 'Beginner', blurb: 'Probability and inference.' },
  { id: 7, title: 'UX Design', field: 'Design', modality: 'Online', difficulty: 'Beginner', blurb: 'User research and prototyping.' },
  { id: 8, title: 'Financial Accounting', field: 'Business', modality: 'In-person', difficulty: 'Beginner', blurb: 'Balance sheets and reporting.' },
  { id: 9, title: 'Marketing Analytics', field: 'Business', modality: 'Online', difficulty: 'Intermediate', blurb: 'Campaigns, funnels and A/B tests.' },
  { id: 10, title: 'Linear Algebra', field: 'Mathematics', modality: 'In-person', difficulty: 'Advanced', blurb: 'Vectors, matrices, eigenvalues.' },
]

export const courseById = (id: number): Course =>
  COURSES.find((c) => c.id === id)!

// ---------------------------------------------------------------------------
// Collaborative-filtering seed data.
//
// A rating is 1..10, or null when the person has not taken that course.
// Row order in a matrix follows COURSES order (index 0 == course id 1).
// ---------------------------------------------------------------------------

export type Rating = number | null

export interface Persona {
  name: string
  blurb: string
  ratings: Rating[] // length === COURSES.length
}

// The five neighbours. Each has a recognizable "taste" so the similarity
// computation produces an intuitive, teachable result.
export const PERSONAS: Persona[] = [
  {
    name: 'Ava',
    blurb: 'Aspiring data scientist',
    //          Py  ML  DL  Web SQL Sta UX  Acc Mkt LinAlg
    ratings: [   9, 10,  8,  6,  8,  9, null, null, 5, 7],
  },
  {
    name: 'Ben',
    blurb: 'Marketing & business',
    ratings: [   5, null, null, 4,  6,  6,  7,  9, 10, null],
  },
  {
    name: 'Chloe',
    blurb: 'Product designer',
    ratings: [   6, null, null, 8,  5, null, 10, null, 7, null],
  },
  {
    name: 'Diego',
    blurb: 'Maths & theory',
    ratings: [   7,  8,  9, null, 6,  9, null, null, null, 10],
  },
  {
    name: 'Emma',
    blurb: 'Curious generalist',
    ratings: [   8,  4, null, 8,  6,  5,  7,  6,  6, null],
  },
]

// "You" — the active learner. CS-leaning, hasn't touched the data-science
// track yet, so a good recommender should surface ML / Statistics / Deep
// Learning via the similar neighbours (Ava, Diego, Emma).
export const DEFAULT_YOU: Rating[] = [
  //  Py  ML   DL   Web SQL Sta  UX  Acc  Mkt LinAlg
  9, null, null, 8, 8, null, 6, null, null, null,
]

export const YOU_NAME = 'You'
