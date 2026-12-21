"""Read-only, local check for the editable, row-based 2026Q3 classroom report."""
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from decimal import Decimal
from pathlib import Path
from xml.etree import ElementTree as ET

BASE = Path(__file__).resolve().parents[1]
WORK = (BASE.parent / '办公区').resolve()
APP = BASE / 'node_modules/.bin/dsoffice'
REFERENCE = json.loads((BASE.parent / 'reference/2026Q3.json').read_text(encoding='utf8'))
DELTAS = {r['部门']: r['合计'] - r['预算'] for r in REFERENCE['rows']}


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def compact(text):
    return re.sub(r'[,，\s]', '', text).replace('−', '-').replace('－', '-').replace('＋', '+')


def amount(text):
    match = re.fullmatch(r'([+-]?)(\d+(?:\.\d+)?)(万?)元?(?:[（(](结余|超支)[）)])?', compact(text))
    if not match:
        return None
    sign, value, unit, label = match.groups()
    check((sign, label) not in (('+', '结余'), ('-', '超支')), '金额正负号与超支或结余标注冲突')
    return Decimal(value) * (10000 if unit else 1) * (-1 if sign == '-' or label == '结余' else 1)


def verify_totals(paragraphs):
    positive = sorted((n for n in DELTAS.values() if n > 0), reverse=True)
    for pattern, expected in [
        (r'(?:超支前三(?:名)?|前三(?:名)?(?:合计)?超支)(?:合计)?', sum(positive[:3])),
        (r'(?:全部超支部门|超支部门|正超支)(?:合计|总额)', sum(positive)),
        (r'(?:全?公司)?净超支', sum(DELTAS.values())),
    ]:
        hits = [m[1] for p in paragraphs for m in re.finditer(
            pattern + r'[为共:：]?([+-]?\d+(?:\.\d+)?万?元?)', compact(p))]
        check(hits and all(amount(v) == expected for v in hits), f'请复核合计标签和金额 {expected:,} 元')


def verify_summary(paragraphs):
    leaders = sorted(DELTAS, key=DELTAS.get, reverse=True)[:3]
    for paragraph in paragraphs:
        positions = [compact(paragraph).find(dept) for dept in leaders]
        if min(positions) >= 0:
            check(positions == sorted(positions), '前三名在标题或说明中的顺序有误')


def verify_rows(xml):
    """Use visible coordinates, not the order of the shapes in the ZIP."""
    cells, bars = [], []
    for shape in xml.findall('./{*}cSld/{*}spTree/{*}sp'):
        off = shape.find('./{*}spPr/{*}xfrm/{*}off')
        ext = shape.find('./{*}spPr/{*}xfrm/{*}ext')
        if off is None or ext is None:
            continue
        x, y = int(off.get('x')), int(off.get('y')) + int(ext.get('cy')) / 2
        name = shape.find('./{*}nvSpPr/{*}cNvPr')
        if name is not None and re.fullmatch(r'bar\d+', name.get('name', '')):
            bars.append((y, int(ext.get('cx'))))
        text = compact(''.join(t.text or '' for t in shape.findall('.//{*}t')))
        if text:
            cells.append((y, x, text))
    rows = sorted(c for c in cells if c[2] in DELTAS)
    check(len(rows) == len(DELTAS) and {r[2] for r in rows} == set(DELTAS),
          '未识别七个独立部门行，其他版式请人工核对，不能仅凭合计通过')
    gap = min(b[0] - a[0] for a, b in zip(rows, rows[1:]))
    check(gap > 0, '部门行重叠，需复核')
    for y, x, dept in rows:
        values = [v for cy, cx, t in sorted(cells, key=lambda c: c[1])
                  if cx > x and abs(cy - y) < gap / 2 and (v := amount(t)) is not None]
        check(values and values[-1] == DELTAS[dept], f'{dept}同行的差额或正负号有误')
    order = [DELTAS[r[2]] for r in rows]
    check(order == sorted(order, reverse=True), '部门未按实际减预算的差额降序排列')
    if bars:
        check(len(bars) == len(rows), '条形数量需复核')
        scale = max(w for _, w in bars) / max(map(abs, order))
        check(scale > 0, '条形长度异常')
        for (cy, width), (y, _, dept) in zip(sorted(bars), rows):
            check(abs(cy - y) < gap / 2 and abs(width - scale * abs(DELTAS[dept])) <= 9525,
                  f'{dept}的条形位置或长度与金额不符')
    return len(bars)


def analyze(source):
    check(source.is_file() and source.resolve().is_relative_to(WORK), '请使用本机 2.0 办公区中的汇报')
    with zipfile.ZipFile(source) as z:
        check(sum(m.file_size for m in z.infolist()) < 64 * 1024 * 1024, '附件超出课堂样本限制')
        check(z.testzip() is None, '文件无法完整解压')
        root = ET.fromstring(z.read('ppt/presentation.xml'))
        size = root.find('{*}sldSz')
        check(size is not None and abs(int(size.get('cx')) / int(size.get('cy')) - 16/9) < 0.002,
              '幻灯片比例应为 16 比 9')
        check(len(root.findall('{*}sldIdLst/{*}sldId')) == 1, '需要一页汇报')
        slides = [name for name in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', name)]
        check(len(slides) == 1, '幻灯片数量不符')
        xml = ET.fromstring(z.read(slides[0]))
        paragraphs = [''.join(n.text or '' for n in p.iter() if n.tag.endswith('}t'))
                      for p in xml.iter() if p.tag.endswith('}p')]
        slide = '\n'.join(paragraphs)
    print('排序校正版。' if '排序校正版' in source.stem else '工作台附件。', 'PPT 可读取，16 比 9，共一页。')
    check(re.search(r'2026年?(?:第?三季度|第?3季度|Q3)', re.sub(r'\s', '', slide), re.I), '需核对季度')
    check('OA' in slide.upper() and ('来源' in slide or '数据' in slide), '需核对数据来源')
    check(all(k in slide for k in ('云帆科技', '内部资料')), '缺少模板页脚')
    verify_totals(paragraphs)
    print('2026Q3、OA 来源、模板页脚和三项合计的标签与数值均通过。')
    count = verify_rows(xml)
    verify_summary(paragraphs)
    print('已逐行核对七个部门、带符号差额和降序。核对条形数', count)
    with tempfile.TemporaryDirectory(prefix='biu-work-b08-') as temp:
        target = Path(temp) / 'renders'
        result = subprocess.run([str(APP), 'render', '--input', str(source), '--output-dir', str(target)],
                                capture_output=True, timeout=60)
        check(result.returncode == 0 and len(list(target.glob('page-*.png'))) == 1, '本机 Office 渲染需复核')
    print('Office 引擎独立渲染为一页。请对照预览检查各金额对应的标签和排版。')


def main():
    if len(sys.argv) > 1 and sys.argv[1] != '--corrected':
        analyze(Path(sys.argv[1]))
    else:
        files = [p for p in WORK.rglob('*.pptx') if p.parent.name == 'Biu-Work产出'
                 and not p.name.startswith(('~', '.')) and not p.is_symlink()
                 and ('排序校正版' in p.stem) == ('--corrected' in sys.argv)]
        check(files, '2.0 办公区未找到相应版本的 PPT')
        analyze(max(files, key=lambda p: p.stat().st_mtime_ns))


if __name__ == '__main__':
    try:
        main()
    except ValueError as err:
        print('检查暂停。', str(err))
        sys.exit(1)
    except (OSError, ET.ParseError, KeyError, zipfile.BadZipFile, subprocess.TimeoutExpired):
        print('文件不完整，或本机 Office 引擎暂不可用。')
        sys.exit(1)
