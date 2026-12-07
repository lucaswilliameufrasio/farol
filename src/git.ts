/** Lê o estado de um checkout: quantos arquivos sujos e quantos commits atrás. */

export interface GitState {
  path: string
  shop: string
  dirty: number
  behind: number
  branch: string | null
}

const SCRIPT = `
cd -- "$1" 2>/dev/null || exit 3
git rev-parse --show-toplevel 2>/dev/null || exit 4
git status --porcelain=v2 --branch --untracked-files=normal 2>/dev/null
`

export function parseGit(path: string, output: string): GitState | null {
  const lines = output.split("\n")
  if (lines.length === 0) return null
  let branch: string | null = null
  let behind = 0
  let dirty = 0

  for (const line of lines) {
    if (line.startsWith("# branch.head ")) {
      const head = line.slice("# branch.head ".length).trim()
      branch = head === "(detached)" ? null : head
      continue
    }
    if (line.startsWith("# branch.ab ")) {
      const match = /\+(\d+)\s+-(\d+)/.exec(line)
      if (match) behind = Number(match[2])
      continue
    }
    if (line.startsWith("1 ") || line.startsWith("2 ") || line.startsWith("u ") || line.startsWith("? ")) {
      dirty++
    }
  }

  return { path, shop: path, dirty, behind, branch }
}

export { SCRIPT }
