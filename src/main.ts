/**
 * farol: mede a sujeira de cada workspace do Herdr e publica como metadata
 * (`$dirty`, `$behind`) para a sidebar. Não tem TUI.
 */
import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"

import { parseGit, SCRIPT, type GitState } from "./git.ts"

const TTL = Number(process.env.FAROL_TTL_MS ?? 180_000)

function home(): string {
  return process.env.HOME ?? ""
}

function herdrBin(): string {
  if (process.env.HERDR_BIN !== undefined && process.env.HERDR_BIN !== "") return process.env.HERDR_BIN
  const candidate = join(home(), ".local", "bin", "herdr")
  return existsSync(candidate) ? candidate : "herdr"
}

function call(args: string[]): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    execFile(herdrBin(), args, { timeout: 15_000, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
      if (error) {
        reject(new Error(`${herdrBin()} ${args.join(" ")}: ${error.message}`))
        return
      }
      try {
        resolve(JSON.parse(stdout) as Record<string, unknown>)
      } catch {
        reject(new Error(`${herdrBin()} ${args.join(" ")} não devolveu JSON`))
      }
    })
  })
}

/** Comandos que respondem com nada no sucesso, como `report-metadata`. */
function run(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(herdrBin(), args, { timeout: 15_000, maxBuffer: 16 * 1024 * 1024 }, (error) => {
      if (error) {
        reject(new Error(`${herdrBin()} ${args.join(" ")}: ${error.message}`))
        return
      }
      resolve()
    })
  })
}

function resultOf(value: Record<string, unknown>): Record<string, unknown> {
  return (value["result"] ?? {}) as Record<string, unknown>
}

interface RawWorkspace {
  workspace_id: string
  label: string
}

interface RawPane {
  cwd?: string
  foreground_cwd?: string
}

function measure(path: string): Promise<GitState | null> {
  return new Promise((resolve) => {
    execFile("sh", ["-c", SCRIPT, "sh", path], { timeout: 15_000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
      if (error) {
        resolve(null)
        return
      }
      resolve(parseGit(path, stdout))
    })
  })
}

async function workspacePaths(id: string): Promise<string[]> {
  const panes = (resultOf(await call(["pane", "list", "--workspace", id]))["panes"] ?? []) as RawPane[]
  const found = new Set<string>()
  for (const pane of panes) {
    const cwd = pane.foreground_cwd ?? pane.cwd ?? ""
    if (cwd !== "") found.add(cwd)
  }
  return [...found]
}

interface Report {
  workspace: string
  label: string
  paths: number
  dirty: number
  behind: number
}

async function report(workspace: RawWorkspace, dryRun: boolean): Promise<Report> {
  const paths = await workspacePaths(workspace.workspace_id)
  const states = await Promise.all(paths.map((path) => measure(path)))
  const valid = states.filter((state): state is GitState => state !== null)
  const dirty = valid.filter((state) => state.dirty > 0).length
  const behind = valid.filter((state) => state.behind > 0).length

  if (!dryRun) {
    await run([
      "workspace",
      "report-metadata",
      workspace.workspace_id,
      "--source",
      "farol",
      "--token",
      `dirty=${dirty} sujos`,
      "--token",
      `behind=${behind} atrás`,
      "--ttl-ms",
      String(TTL),
    ])
  }

  return { workspace: workspace.workspace_id, label: workspace.label, paths: paths.length, dirty, behind }
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run")
  const list = resultOf(await call(["workspace", "list"]))
  const workspaces = (list["workspaces"] ?? []) as RawWorkspace[]

  const reports: Report[] = []
  const errors: string[] = []
  for (const workspace of workspaces) {
    try {
      reports.push(await report(workspace, dryRun))
    } catch (error) {
      errors.push(`${workspace.label}: ${(error as Error).message}`)
    }
  }

  if (dryRun) {
    console.log(JSON.stringify({ reports, errors }, null, 2))
    return
  }

  const dirty = reports.filter((item) => item.dirty > 0).length
  console.log(`farol: ${reports.length} workspaces · ${dirty} com sujeira${errors.length > 0 ? ` · ${errors.length} erros` : ""}`)
  for (const error of errors) console.error(`farol: ${error}`)
}

main().catch((error: unknown) => {
  console.error(`farol: ${(error as Error).message}`)
  process.exit(1)
})
