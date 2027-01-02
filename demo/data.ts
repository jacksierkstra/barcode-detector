import type { SymbolData } from './symbol.ts'

/** Written by `build.mjs`. */
export interface Data {
  /** Gzipped bytes. */
  sizes: { wasm: number; js: number }
  symbols: SymbolData[]
  benchmark: {
    version: string
    commit: string
    /** The symbols of `CARDS` in `chart.ts`, in the same order. */
    cards: SymbolData[]
    /** Holds the address of the phone's page. */
    phonePage: SymbolData
  }
}

export async function loadData(): Promise<Data> {
  const response = await fetch('./data.json')
  if (!response.ok) throw new Error(`could not load the demo data: HTTP ${response.status}`)
  return (await response.json()) as Data
}
