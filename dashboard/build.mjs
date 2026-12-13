import {build, context} from 'esbuild'
import {mkdir, copyFile} from 'node:fs/promises'
import {existsSync, realpathSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const serve = process.argv.includes('--serve')
await mkdir('dist', {recursive:true})
await copyFile('index.html', 'dist/index.html')
const options = {
  entryPoints: ['./src/main.tsx'], bundle: true, outdir: 'dist', target: 'es2022',
  minify: !serve, legalComments: 'external', logLevel: 'info',
  define: {'process.env.NODE_ENV': '"production"'}
}
// Some managed Windows workspaces allow reading project files but deny
// directory listings higher in the tree. Resolve imports from this package
// in that case, without scanning ancestor directories for configuration.
try {
  realpathSync('.')
} catch (error) {
  if (!['EPERM','EACCES'].includes(error.code)) throw error
  options.jsx = 'automatic'
  options.tsconfigRaw = {}
  options.plugins = [{
    name: 'project-imports',
    setup(builder) {
      builder.onResolve({filter: /.*/}, ({path, resolveDir}) => {
        if (path.startsWith('data:')) return {path, external:true}
        if (!path.startsWith('.')) return {path:fileURLToPath(import.meta.resolve(path))}
        const base = resolve(resolveDir, path)
        const file = ['', '.ts', '.tsx', '.js'].map(ext => base+ext).find(existsSync)
        if (file) return {path:file}
      })
    }
  }]
}
if (serve) {
  const ctx = await context(options)
  await ctx.watch()
  await ctx.serve({host:'127.0.0.1', port:4173, servedir:'dist'})
} else {
  await build(options)
}
