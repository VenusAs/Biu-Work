import { readFileSync } from 'node:fs'
const file = (name) =>
  JSON.parse(readFileSync(new URL('../课堂资料/原版/Biu-Work-1.0/' + name + '.json', import.meta.url)))
export const sh = file('fixtures/shanghai'),
  sz = file('fixtures/shenzhen'),
  q3 = file('fixtures/expense-stats')
export const contract = (code) => file('contracts/' + code)
export const original = {
  form_code: 'TRIP',
  application_no: sh.validRequest.data.trip_no,
  status: '已通过',
  reimbursed: false,
  data: sh.original,
}
export const policy = {
  state: 'done',
  level: 'P6',
  city: '上海',
  city_tier: '一线城市',
  lodging_limit: 600,
  conclusion: '住宿每晚 600 元',
  sources: [
    {
      title: '差旅费用标准与出差申请规定',
      number: '云帆财〔2025〕20 号',
      clause: '第四条',
      knowledge_id: 'test-rule',
    },
  ],
}
export const doc =
  '差旅费用标准与出差申请规定 云帆财〔2025〕20 号 状态 现行 第四条 上海 深圳 P6 住宿标准 600 元/晚'
