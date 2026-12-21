"""Offline tests for B08. The data is the teacher's 2026Q3 fixture."""
import runpy
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

report = runpy.run_path(str(Path(__file__).with_name('verify-report.py')))
rows = sorted(report['DELTAS'].items(), key=lambda pair: -pair[1])


def slide(items, misplaced_sign=False, min_width=0):
    root = ET.Element('sld')
    tree = ET.SubElement(ET.SubElement(root, 'cSld'), 'spTree')
    # Mimic the editable chart in reverse XML order to test screen-coordinate sorting.
    for i, (name, delta) in reversed(list(enumerate(items))):
        value = abs(delta) if misplaced_sign else delta
        for x, field, text in [(0, 'dept', name), (1, 'bar', ''), (2, 'val', f'{value:+,}')]:
            shape = ET.SubElement(tree, 'sp')
            ET.SubElement(ET.SubElement(shape, 'nvSpPr'), 'cNvPr', name=field + str(i))
            frame = ET.SubElement(ET.SubElement(shape, 'spPr'), 'xfrm')
            ET.SubElement(frame, 'off', x=str(x * 4000000), y=str(i * 300000))
            ET.SubElement(frame, 'ext', cx=str(max(abs(delta) * 60, min_width)), cy='100000')
            ET.SubElement(shape, 't').text = text
    return root


class ReportTest(unittest.TestCase):
    def test_read_position_and_accept_ties(self):
        self.assertEqual(report['verify_rows'](slide(rows[:-2] + rows[-2:][::-1])), 7)

    def test_reject_order_and_wrong_label(self):
        for i in (1, 4):
            changed = rows.copy()
            changed[i], changed[i+1] = changed[i+1], changed[i]
            with self.assertRaisesRegex(ValueError, '降序'):
                report['verify_rows'](slide(changed))
        with self.assertRaisesRegex(ValueError, '前三名'):
            report['verify_summary'](['销售部、实施交付部、市场部'])
        with self.assertRaisesRegex(ValueError, '正负号'):
            report['verify_rows'](slide(rows, misplaced_sign=True))
        with self.assertRaisesRegex(ValueError, '条形'):
            report['verify_rows'](slide(rows, min_width=381000))

    def test_totals_and_units(self):
        report['verify_totals'](['超支前三合计 9.5 万元', '全部超支部门合计 96,200 元', '公司净超支 75,700 元'])
        with self.assertRaisesRegex(ValueError, '合计标签'):
            report['verify_totals'](['超支前三合计 96,200 元', '全部超支部门合计 95,000 元', '公司净超支 75,700 元'])


if __name__ == '__main__':
    unittest.main()
