import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm, mkdir, copyFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sh, sz, q3, policy } from './fixtures.mjs'
import { stats } from '../src/business.mjs'
import { deliver } from '../src/office.mjs'
import { registerFile, fileFor } from '../src/download.mjs'
import { root } from '../src/env.mjs'
import JSZip from 'jszip'
import ExcelJS from 'exceljs'
const state = {
  me: sh.identity,
  trip: { ...sz.receipt, data: sz.request.data },
  policy: { ...policy, city: '深圳' },
  report: stats('2026Q3', q3),
}
for (const kind of ['xlsx', 'docx', 'pptx'])
  test('A05/A06 离线文件回读 ' + kind, async (t) => {
    const folder = await mkdtemp(join(tmpdir(), 'biu-work-test-'))
    t.after(() => rm(folder, { recursive: true, force: true }))
    const out = await deliver(kind, state, folder)
    const buf = await readFile(out.path)
    const z = await JSZip.loadAsync(buf, { checkCRC32: true })
    assert.ok(out.note.length <= 120)
    if (kind === 'xlsx') {
      const book = new ExcelJS.Workbook()
      await book.xlsx.load(buf)
      const s = book.getWorksheet('出差预算')
      assert.equal(s.getCell('E8').result, 4650)
      assert.equal(s.getCell('E6').formula, 'C6*D6')
      assert.ok(s.getCell('A1').value.includes(sz.receipt.application_no))
    } else if (kind === 'docx') {
      const xml = await z.file('word/document.xml').async('string')
      for (const t of ['2026-12-22', '2026-12-23', '2026-12-24', '4,650', sz.receipt.application_no, '待订'])
        assert.ok(xml.includes(t))
    } else {
      const xml = await z.file('ppt/slides/slide1.xml').async('string')
      for (const t of ['销售部', '52,000', '28,000', '15,000', '2026Q3', 'OA', '95,000'])
        assert.ok(xml.includes(t))
    }
    const id = registerFile(out.path, out.name).split('=')[1]
    assert.equal(fileFor(id).status, 200)
    assert.equal(fileFor('../biu-work.env').status, 404)
    const samples = join(root, '验收样本', '离线测试', 'Biu-Work产出')
    await mkdir(samples, { recursive: true, mode: 0o700 })
    await copyFile(out.path, join(samples, out.name), constants.COPYFILE_EXCL).catch((e) => {
      if (e.code !== 'EEXIST') throw e
    })
  })
test('资料缺失时仅中止文件操作', async () => {
  await assert.rejects(deliver('pptx', { ...state, report: null }, root))
  assert.equal(state.trip.application_no, sz.receipt.application_no)
})
