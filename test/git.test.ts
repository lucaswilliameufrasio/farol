import assert from "node:assert/strict"
import { test } from "node:test"

import { parseGit } from "../src/git.ts"

const SAMPLE = `# branch.oid abc123
# branch.head feat/x
# branch.ab +2 -3
1 .M N... 100644 100644 100644 abc abc file.ts
1 M. N... 100644 100644 100644 abc abc outro.ts
? novo.ts
u UU N... 100644 100644 100644 abc abc conflito.ts
`

test("conta sujos, atrás e branch", () => {
  const state = parseGit("/x", SAMPLE)
  assert.equal(state?.dirty, 4)
  assert.equal(state?.behind, 3)
  assert.equal(state?.branch, "feat/x")
})

test("detached e saída vazia", () => {
  assert.equal(parseGit("/x", "# branch.head (detached)\n")?.branch, null)
  assert.equal(parseGit("/x", "")?.dirty, 0)
})
