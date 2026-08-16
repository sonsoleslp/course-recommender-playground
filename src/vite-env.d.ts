/// <reference types="vite/client" />

declare module '*.py?raw' {
  const content: string
  export default content
}
declare module '*.csv?raw' {
  const content: string
  export default content
}
