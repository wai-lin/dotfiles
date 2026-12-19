Implement src/lib.ts with two exported functions. Run `bun test` until it passes. Don't edit test files.

1. mergeIntervals(list: [number, number][]): [number, number][]
   Merge overlapping or touching intervals ([1,3] and [3,5] merge). Input may be unsorted; an interval may be given as [hi, lo] (normalize it). Return sorted by start. Don't mutate the input.

2. parseDuration(s: string): number  — milliseconds
   Units: d, h, m, s, ms. Parts may have decimals ("1.5h") and may be separated by spaces ("1h 30m").
   Each unit at most once, and units must go from largest to smallest ("30m1h" is invalid).
   Throw an Error for: empty or blank input, a number with no unit, an unknown unit, a repeated unit, wrong order, negative numbers.
