// Channel values run 0–255 and are not necessarily whole numbers: the steps in between keep full
// precision and only `toHex` rounds.
export type Rgb = { r: number; g: number; b: number }
