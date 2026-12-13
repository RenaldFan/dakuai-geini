#!/usr/bin/env node
/**
 * 零外部依赖轻量构建脚本：
 * 把 src/ 下全部 ES 模块按拓扑顺序打包内联进 docs/index.html，同时内联 styles/game.css，
 * 游戏逻辑、绘制、样式内联，欢迎封面与图标保留独立的相对路径。
 */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { chrome } from './chrome.mjs';
import { coverArt } from '../src/render/cottage.js';
import { pet, svg, palette } from '../src/render/mascot.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DOCS = path.join(ROOT, 'docs');

const MODULE_ORDER = [
  'engine/sim',
  'engine/solver',
  'engine/advice',
  'levels/campaign',
  'levels/daily',
  'storage/save',
  'audio/synth',
  'render/mascot',
  'render/cottage',
  'render/icons',
  'render/sprites',
  'render/boardView',
  'render/particles',
  'render/finale',
  'render/gallery',
  'main',
].map((name) => 'src/' + name + '.js');

function stripModuleSyntax(code, relPath) {
  // 去掉 import ... from '...'; 语句（支持多行）
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // 去掉 export { ... };
  out = out.replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
  // 将 export function / export class / export const / export let 转为普通声明
  out = out.replace(/^\s*export\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)/gm, '');
  return `\n/* ===== ${relPath} ===== */\n${out.trim()}\n`;
}

fs.mkdirSync(DOCS, { recursive: true });

// 1. 组装单文件 IIFE 脚本，并检查顶层符号无冲突
const included = new Set();
const chunks = MODULE_ORDER.map((rel) => {
  const full = path.join(ROOT, rel);
  const src = fs.readFileSync(full, 'utf8');
  if (included.has(full)) throw new Error('模块重复 ' + rel);
  for (const [, dep] of src.matchAll(/^import\s+[\s\S]*?\sfrom\s+['"]([^'"]+)['"]/gm)) {
    if (!included.has(path.resolve(path.dirname(full), dep))) {
      throw new Error(rel + ' 依赖未按顺序内联 ' + dep);
    }
  }
  included.add(full);
  return stripModuleSyntax(src, rel);
});

const workerJs =
  chunks.slice(0, 3).join('\n') +
  'let active; self.onmessage=({data})=>{active=data.token;if(data.states)think(data,result=>postMessage(result),id=>active===id)};';
new Function(workerJs);
const bundledJs = `(function () {\n'use strict';\n${chunks.join('\n')}\n})();\n`;
// 防 </script> 意外截断
const safeBundledJs = bundledJs.replace(/<\/script>/gi, '<\\/script>');
// 只做语法检查，不运行页面。
new Function(safeBundledJs);

// 2. 读取 CSS 与 HTML 模板
const css = fs.readFileSync(path.join(ROOT, 'styles/game.css'), 'utf8');
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const publicBaseUrl = process.env.PUBLIC_BASE_URL ?? 'https://renaldfan.github.io/dakuai-geini';
if (publicBaseUrl) {
  if (!/^https?:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[a-z0-9._~%/-]*)?$/i.test(publicBaseUrl))
    throw Error('PUBLIC_BASE_URL 格式错误');
  const normalized = publicBaseUrl.replace(/\/+$/, '');
  html = html.replace('content="./share-cover.jpg"', `content="${normalized}/share-cover.jpg"`);
  if (!html.includes('og:url')) {
    html = html.replace(
      '<meta property="og:type" content="website" />',
      `<meta property="og:type" content="website" />\n  <meta property="og:url" content="${normalized}/" />`,
    );
  }
}

html = html.replace('<link rel="stylesheet" href="./styles/game.css" />', `<style>\n${css}\n  </style>`);

html = html.replace(
  '<script type="module" src="./src/main.js"></script>',
  () =>
    `<script id="solver-code" type="text/plain">${workerJs}</script><script>\n${safeBundledJs}\n  </script>`,
);
if (
  !html.includes('<title>猪猪滑滑贴') ||
  !html.includes('property="og:image"') ||
  !html.includes(safeBundledJs) ||
  !html.includes(css) ||
  /<(?:script|link|img)\b[^>]*(?:href|src)="https?:/i.test(html)
) {
  throw new Error('标题、分享元数据或静态资源校验失败');
}

const cover = coverArt();
if (
  /<script[^>]+src=|<link rel="stylesheet"|@import|url\(https?:|\bfetch\s*\(|XMLHttpRequest|\p{Extended_Pictographic}/iu.test(
    html + cover,
  )
) {
  throw Error('发现未内联资源或不支持的图形字符');
}
const favicon = svg('-58 -53 122 112', palette() + pet());
if (process.argv.includes('--check')) {
  for (const [file, expected] of Object.entries({
    'docs/index.html': html,
    'favicon.svg': favicon,
    'share-cover.svg': cover,
  })) {
    if (fs.readFileSync(path.join(ROOT, file), 'utf8') !== expected) throw Error(file + ' 与源码不同步');
  }
  for (const file of ['share-cover.jpg', 'favicon.svg']) {
    if (!fs.readFileSync(path.join(ROOT, file)).equals(fs.readFileSync(path.join(DOCS, file))))
      throw Error(file + ' 未同步');
  }
  const jpg = fs.readFileSync(path.join(ROOT, 'share-cover.jpg'));
  const frame = jpg.indexOf(Buffer.from([0xff, 0xc0]));
  if (frame < 0 || jpg.readUInt16BE(frame + 5) !== 960 || jpg.readUInt16BE(frame + 7) !== 960)
    throw Error('封面尺寸错误');
  console.log('构建与源码一致');
  process.exit(0);
}
await chrome(async ({ size, js, shot }) => {
  await size(960, 960, 1);
  await js(
    `document.head.innerHTML='<meta name="viewport" content="width=device-width">';document.body.style.margin="0";document.body.innerHTML=` +
      JSON.stringify(cover) +
      ';document.fonts.ready.then(()=>true)',
  );
  fs.writeFileSync(path.join(ROOT, 'share-cover.jpg'), await shot('jpeg'));
});
fs.writeFileSync(path.join(ROOT, 'share-cover.svg'), cover);
fs.writeFileSync(path.join(ROOT, 'favicon.svg'), favicon);
const REQUIRED_ASSETS = ['favicon.svg', 'share-cover.jpg'];
for (const asset of REQUIRED_ASSETS) {
  const srcPath = path.join(ROOT, asset);
  if (!fs.existsSync(srcPath)) {
    console.error(`[build] 缺少必需静态资源：${asset}`);
    process.exit(1);
  }
  fs.copyFileSync(srcPath, path.join(DOCS, asset));
}

fs.writeFileSync(path.join(DOCS, 'index.html'), html, 'utf8');

// 二次校验 og:image 指向的文件确实在 docs/ 内存在
const ogMatch = html.match(/property="og:image"\s+content="([^"]+)"/);
if (ogMatch) {
  const fileName = path.basename(ogMatch[1]);
  if (!fs.existsSync(path.join(DOCS, fileName))) {
    console.error(`[build] og:image 引用的文件在 docs/ 中不存在：${fileName}`);
    process.exit(1);
  }
}

console.log('gzip', gzipSync(html).length, 'bytes');
const bytes = Buffer.byteLength(html, 'utf8');
console.log(
  `[build] 已生成 docs/index.html (${(bytes / 1024).toFixed(1)} KB 原始单文件，脚本样式内联，封面与图标本地加载)`,
);
