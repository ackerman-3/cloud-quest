import { execFileSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// SINGLE=1 이면 미리보기용 단일 HTML 파일로 빌드합니다.
const single = process.env.SINGLE === '1'

// 빌드마다 바뀌는 버전 값. 앱에 넣고(__BUILD__), 같은 값을 version.json으로도 내보낸다.
// 아이폰 홈 화면 앱이 다시 보일 때 version.json과 비교해 새 버전이면 새로고침한다(src/update.ts).
const BUILD = Date.now().toString(36)
const versionFile = (): Plugin => ({
  name: 'version-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: BUILD }) })
  },
})

// 아이폰 앱에 담는 한 파일 빌드(npm run build:app → dist-app/index.html).
// 바깥 파일을 부르는 링크를 빼고, 어느 커밋으로 만들었는지 적는다. 커밋하지 않은 변경이 있으면 만들지 않는다
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8' }).trim()
const appPage = (): Plugin => ({
  name: 'app-page',
  buildStart() {
    if (process.env.SINGLE || process.env.VITE_DEMO_SERVER || process.env.VITE_PREVIEW_LINES) throw new Error('미리보기 설정(SINGLE, VITE_…)을 켠 채로는 앱에 담을 수 없어요.')
    const dirty = git('status', '--porcelain')
    if (dirty) throw new Error(`커밋하지 않은 변경이 있어요. 커밋한 뒤 다시 해 주세요.\n${dirty}`)
  },
  transformIndexHtml: (html) => html.replace(/\s*<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '').replace('</head>', `  <meta name="cq-web-commit" content="${git('rev-parse', 'HEAD')}" />\n  </head>`),
})

export default defineConfig(({ mode }) => {
  const app = mode === 'app'
  return {
    base: './',
    define: { __BUILD__: JSON.stringify(BUILD) },
    publicDir: app ? false : 'public',
    plugins: [react(), ...(app ? [appPage(), viteSingleFile()] : single ? [viteSingleFile()] : [versionFile()])],
    // 사용자 앱(index.html)과 운영자 페이지(admin.html)를 따로 묶는다. 단일 파일 미리보기에는 사용자 앱만 들어간다
    build: app || single ? { outDir: app ? 'dist-app' : 'dist-single', assetsInlineLimit: 100_000_000 } : { outDir: 'dist', rollupOptions: { input: ['index.html', 'admin.html'] } },
  }
})
