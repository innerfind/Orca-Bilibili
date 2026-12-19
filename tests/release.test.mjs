import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = file => readFile(join(root, file), 'utf8')

test('README 与清单版本、最低 Orca 版本、许可一致', async () => {
  const manifest = JSON.parse(await read('orca-plugin.json'))
  const pkg = JSON.parse(await read('package.json'))
  const readme = await read('README.md')
  assert.equal(pkg.version, manifest.version)
  assert.ok(readme.includes(manifest.version))
  assert.ok(readme.includes('orca plugin install innerfind/Orca-Bilibili@v' + manifest.version))
  assert.ok(readme.includes(manifest.engines.orca.replace('>=', '')))
  assert.ok((await read('LICENSE')).startsWith(manifest.license + ' License'))
})

test('市场名称和简介包含 Bilibili 中英文关键词，面板标题简短', async () => {
  const { name, description, contributes } = JSON.parse(await read('orca-plugin.json'))
  assert.ok(name.includes('哔哩哔哩') && name.includes('Bilibili'))
  for (const alias of ['bilibili', 'B 站', '视频', '登录']) {
    assert.ok(description.toLowerCase().includes(alias.toLowerCase()), alias)
  }
  assert.equal(contributes.panels.find(panel => panel.id === 'bili')?.title, 'Bilibili')
})

test('商城图标、封面和两张功能截图符合发布规格', async () => {
  const { icon, cover, screenshots } = JSON.parse(await read('orca-plugin.json'))
  const media = async (rel, limitKiB) => {
    assert.match(rel, /^assets\/marketplace\/[a-z-]+\.(png|jpg)$/)
    const data = await readFile(join(root, rel))
    assert.ok(data.length <= limitKiB * 1024, rel)
    return data
  }
  function pngSize(data) {
    assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    return [data.readUInt32BE(16), data.readUInt32BE(20)]
  }
  assert.deepEqual(pngSize(await media(icon, 256)), [256, 256])
  assert.ok(cover.alt.trim())
  const jpeg = await media(cover.path, 1024)
  assert.equal(jpeg.readUInt16BE(0), 0xffd8)
  assert.equal(jpeg.readUInt16BE(jpeg.length - 2), 0xffd9)
  assert.deepEqual(
    screenshots.map(s => s.path),
    ['browse', 'display'].map(name => 'assets/marketplace/' + name + '.png')
  )
  for (const shot of screenshots) {
    assert.ok(shot.alt.trim() && shot.caption.trim(), shot.path)
    assert.deepEqual(pngSize(await media(shot.path, 1536)), [1600, 1000])
  }
})

test('README 链接、静态图片和页内锚点有效', async () => {
  const readme = await read('README.md')
  const paths = [...readme.matchAll(/\]\(([^)]+)\)|(?:src|href)="([^"]+)"/g)].map(m => m[1] || m[2])
  for (const rel of paths) {
    if (/^https?:/.test(rel)) continue
    if (rel.startsWith('#')) {
      assert.ok(
        readme.split('\n').some(line => line.trim().replace(/^#+\s*/, '') === rel.slice(1)),
        rel
      )
    } else {
      assert.ok(!rel.includes('.orca/'), rel)
      assert.ok((await stat(join(root, rel))).size > 0, rel)
    }
  }
})
