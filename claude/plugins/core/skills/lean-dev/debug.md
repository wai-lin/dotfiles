# Debugging

Redact secrets in every command and output you show; quote only the lines that carry the signal.

## 1. Build a feedback loop first

Before reading much code, get a fast pass/fail signal that goes red on this bug. With one, the cause falls out; without one, reading code is guessing. In rough order of preference:

1. a failing test at the nearest seam;
2. a curl or HTTP script against the running server;
3. a CLI run on a fixture, diffed against known-good output;
4. a headless browser script asserting on the DOM, console or network;
5. a captured payload or event replayed through the code path;
6. a throwaway harness calling the code path directly;
7. a loop over many random inputs, for "sometimes wrong" bugs;
8. a bisect between a good and a bad commit or version.

Put the loop in a script in the scratchpad so each run is one call.

## 2. Narrow it

- Reproduce first. If it won't reproduce, find out what differs (input, env, version, timing) before touching code.
- Form one hypothesis at a time, and say what result would disprove it before running the check.
- Change one thing per run. Bisect inputs or commits instead of reading everything.
- Read the actual error, stack and logs in full; the first error is usually the real one.

## 3. Fix at the root

- Trace the symptom back to the first place state went wrong, and fix there, once, in shared code if callers share it.
- After two failed fixes on one assumption, test the assumption itself.
- Keep the loop's test as a regression test when it is cheap and meaningful.
- Remove debug logging and throwaway harnesses before committing.
