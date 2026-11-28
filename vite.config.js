// vite.config.js

import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'
import glsl from 'vite-plugin-glsl'

// visible build id: short git hash ("*" = uncommitted changes) + UTC build time, unique per deploy
function buildId () {
  const git = (...args) => {
    try {
      return execFileSync('git', args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    } catch {
      return ''
    }
  }
  const hash = git('rev-parse', '--short', 'HEAD') || 'nogit'
  // dist/ is tracked and rewritten by every build, so it does not count as a change
  const dirty = git('status', '--porcelain', '--', '.', ':!dist') ? '*' : ''
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
  return `${hash}${dirty} · ${stamp} UTC`
}

// the dev server keeps the "dev" placeholder of index.html
function buildIdPlugin () {
  const placeholder = '<span id="build">dev</span>'
  return {
    name: 'build-id',
    apply: 'build',
    transformIndexHtml (html) {
      if (!html.includes(placeholder)) throw new Error('build placeholder not found in index.html')
      const id = buildId()
      console.log('\nbuild id:', id)
      return html.replace(placeholder, `<span id="build">${id}</span>`)
    }
  }
}

export default defineConfig(() => {
  return {
    plugins: [
      glsl(),
      buildIdPlugin()
    ],
    build: {
      // cssCodeSplit: true,
      minify: "esbuild",
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        input: {
          index: "./index.html",
        },
        output: {
          /* manualChunks: {
            three: [ "three" ],
            meyda: [ "meyda" ],
            rxjs: [ "rxjs" ]
          } */
        }
      }
    }
  }
})
