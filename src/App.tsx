import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_YOU, type Persona, type Rating } from './lib/data'
import { CHART_COLORS, ThemeContext, initialTheme, type Theme } from './lib/theme'
import ContentBased from './components/ContentBased'
import Collaborative from './components/Collaborative'
import ItemItem from './components/ItemItem'
import MatrixFactor from './components/MatrixFactor'
import Hybrid from './components/Hybrid'
import ColdStart from './components/ColdStart'
import { clonePersonas, type MatrixState } from './components/RatingsMatrix'
import { Icon, type IconName } from './components/Icon'

type Tab = 'content' | 'collab' | 'itemitem' | 'mf' | 'hybrid' | 'coldstart'

interface TabDef {
  id: Tab
  icon: IconName
  title: string
  sub: string
}

const TABS: TabDef[] = [
  { id: 'content', icon: 'tag', title: 'Content-based', sub: 'By course characteristics' },
  { id: 'collab', icon: 'users', title: 'Collaborative', sub: 'By people like you' },
  { id: 'itemitem', icon: 'layers', title: 'Item–item', sub: 'By similar courses' },
  { id: 'mf', icon: 'target', title: 'Matrix factorization', sub: 'Latent factors' },
  { id: 'hybrid', icon: 'sliders', title: 'Hybrid', sub: 'Blend content + collaborative' },
  { id: 'coldstart', icon: 'star', title: 'Cold start', sub: 'Recommending a new learner' },
]

export default function App() {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [tab, setTab] = useState<Tab>('content')

  // Shared ratings matrix — every collaborative-family tab reads and edits it.
  const [you, setYou] = useState<Rating[]>([...DEFAULT_YOU])
  const [personas, setPersonas] = useState<Persona[]>(clonePersonas())
  const matrix: MatrixState = { you, setYou, personas, setPersonas }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('crp-theme', theme)
    } catch {
      /* ignore */
    }
  }, [theme])

  const themeCtx = useMemo(
    () => ({
      theme,
      colors: CHART_COLORS[theme],
      toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    }),
    [theme],
  )

  return (
    <ThemeContext.Provider value={themeCtx}>
      <div className="app">
        <header className="header">
          <div>
            <h1>Course Recommender Playground</h1>
            <div className="sub">
              Six recommender strategies over one shared dataset. Tweak the inputs and watch the
              recommendations — and the maths behind them — update live. Everything runs in your
              browser.
            </div>
          </div>
          <div className="badges">
            <span className="badge sci">React + TypeScript</span>
            <span className="badge safe">100% client-side</span>
            <button className="iconbtn withicon" onClick={themeCtx.toggle} title="Toggle theme">
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>
        </header>

        <nav className="mainseg">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`mainseg-btn ${tab === t.id ? 'on' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <span className="mainseg-ic">
                <Icon name={t.icon} size={18} />
              </span>
              <span className="mainseg-text">
                <span className="mainseg-title">{t.title}</span>
                <span className="mainseg-sub">{t.sub}</span>
              </span>
            </button>
          ))}
        </nav>

        {tab === 'content' && <ContentBased />}
        {tab === 'collab' && <Collaborative {...matrix} />}
        {tab === 'itemitem' && <ItemItem {...matrix} />}
        {tab === 'mf' && <MatrixFactor {...matrix} />}
        {tab === 'hybrid' && <Hybrid {...matrix} />}
        {tab === 'coldstart' && <ColdStart {...matrix} />}

        <footer className="footer">
          Built as a teaching demo — the algorithms live in <code>src/lib/recommend.ts</code>.
        </footer>
      </div>
    </ThemeContext.Provider>
  )
}
