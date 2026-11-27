// 掃描各區域資料夾，把檔案樹寫進 index.html 的 `var TREE = ...;` 那一行。
// 新增／移除 HTML 後執行：node build.js（Cloudflare Pages 部署時也會自動執行）
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const INDEX = path.join(ROOT, 'index.html');
const SKIP = new Set(['md', 'node_modules', '.git', '.github']);

// 資料夾名稱前面的「1-」只用來排序，顯示時拿掉
const label = (name) => name.replace(/^\d+[-.]\s*/, '');
const byNumber = (a, b) => a.localeCompare(b, 'zh-Hant', { numeric: true });

function htmlFiles(dir, relDir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.html'))
    .map((d) => d.name)
    .sort(byNumber)
    .map((name) => ({
      n: name,
      p: relDir + '/' + name,
      s: fs.statSync(path.join(dir, name)).size,
    }));
}

function subDirs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !SKIP.has(d.name) && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort(byNumber);
}

const tree = [];
for (const top of subDirs(ROOT)) {
  const topPath = path.join(ROOT, top);
  const files = htmlFiles(topPath, top);
  for (const sub of subDirs(topPath)) {
    const children = htmlFiles(path.join(topPath, sub), top + '/' + sub);
    if (children.length) files.push({ group: true, n: label(sub), total: children.length, children });
  }
  const total = files.reduce((sum, f) => sum + (f.group ? f.total : 1), 0);
  if (total) tree.push({ name: label(top), total, files });
}

const html = fs.readFileSync(INDEX, 'utf8');
const next = html.replace(/^var TREE = .*;$/m, () => 'var TREE = ' + JSON.stringify(tree) + ';');
if (next === html && !html.includes('var TREE = ' + JSON.stringify(tree) + ';')) {
  throw new Error('index.html 找不到 `var TREE = ...;` 這一行');
}
fs.writeFileSync(INDEX, next);
console.log('已更新 index.html：' + tree.length + ' 個區域，' +
  tree.reduce((s, f) => s + f.total, 0) + ' 個頁面');
