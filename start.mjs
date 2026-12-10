import { spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const backend = join(root, 'backend', 'app')
const frontend = join(root, 'frontend')
const phpIni = join(root, 'backend', 'php.ini')
const viteCli = join(frontend, 'node_modules', 'vite', 'bin', 'vite.js')

const wingetPackages = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages')
const phpPackage = existsSync(wingetPackages)
  ? readdirSync(wingetPackages).find((name) => name.startsWith('PHP.PHP.8.3_'))
  : undefined
const phpExe = phpPackage ? join(wingetPackages, phpPackage, 'php.exe') : 'php'

for (const [label, path] of [['PHP config', phpIni], ['Vite', viteCli]]) {
  if (!existsSync(path)) {
    console.error(`${label} not found: ${path}`)
    process.exit(1)
  }
}

console.log('\n  HE Campus is starting…')
console.log('  Dashboard: http://127.0.0.1:5173')
console.log('  API:       http://127.0.0.1:8000/api/dashboard\n')

const api = spawn(phpExe, [
  '-c', phpIni,
  '-S', '127.0.0.1:8000',
  '-t', join(backend, 'public'),
  'public/index.php',
], { cwd: backend, stdio: 'inherit' })

const ui = spawn(process.execPath, [viteCli, '--host', '127.0.0.1', '--open'], {
  cwd: frontend,
  stdio: 'inherit',
})

let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  if (api.exitCode === null) api.kill()
  if (ui.exitCode === null) ui.kill()
  process.exitCode = code
}

api.on('error', (error) => {
  console.error(`Could not start the PHP API: ${error.message}`)
  stop(1)
})
ui.on('error', (error) => {
  console.error(`Could not start Vite: ${error.message}`)
  stop(1)
})
api.on('exit', (code) => {
  if (!stopping) {
    console.error(`The PHP API stopped${code === 0 ? '.' : ` with exit code ${code}.`}`)
    stop(code ?? 1)
  }
})
ui.on('exit', (code) => {
  if (!stopping) stop(code ?? 0)
})
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
