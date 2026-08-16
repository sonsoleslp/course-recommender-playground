import { createContext, useContext } from 'react'

export type Theme = 'dark' | 'light'

// Chart colors can't read CSS variables reliably inside Recharts SVG, so we keep a
// parallel JS palette per theme and feed it through context.
export interface ChartColors {
  grid: string
  axisText: string
  axisTextStrong: string
  bar: string
  refZero: string
  refDiag: string
  tooltipBg: string
  tooltipBorder: string
  tooltipText: string
  pos: string
  neg: string
  heatRgb: string // "r,g,b" for confusion-matrix heat cells
}

export const CHART_COLORS: Record<Theme, ChartColors> = {
  dark: {
    grid: '#263252',
    axisText: '#93a1c9',
    axisTextStrong: '#c7d2fe',
    bar: '#7c8cff',
    refZero: '#4a5678',
    refDiag: '#f0a35e',
    tooltipBg: '#151d33',
    tooltipBorder: '#263252',
    tooltipText: '#e6ecff',
    pos: '#ef6f6c',
    neg: '#4f8cff',
    heatRgb: '124,140,255',
  },
  light: {
    grid: '#e2e8f5',
    axisText: '#5a6785',
    axisTextStrong: '#3f4d73',
    bar: '#5b6bff',
    refZero: '#c2cce0',
    refDiag: '#e0862f',
    tooltipBg: '#ffffff',
    tooltipBorder: '#d3dcf0',
    tooltipText: '#1a2340',
    pos: '#e5484d',
    neg: '#3b6fe0',
    heatRgb: '91,107,255',
  },
}

interface ThemeContextValue {
  theme: Theme
  colors: ChartColors
  toggle: () => void
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  colors: CHART_COLORS.dark,
  toggle: () => {},
})

export const useTheme = () => useContext(ThemeContext)

export function tooltipStyle(c: ChartColors) {
  return {
    background: c.tooltipBg,
    border: `1px solid ${c.tooltipBorder}`,
    borderRadius: 8,
    color: c.tooltipText,
    fontSize: 12,
  }
}

export function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('pp-theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* ignore */
  }
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: light)').matches) {
    return 'light'
  }
  return 'dark'
}
