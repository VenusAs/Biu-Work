/**
 * Biu-Work 前端（dsh 0.3.0-rc.1 client 插件；纯 JS、无打包；React 经 require 取得）
 * slot 组件里不能用 hooks（壳把 slot 当普通函数调用），有状态的部分写成 class 组件。
 */
window.__ModuleLoader__.load({
  id: 'dsh-biu-work-brand',
  factory: (require) => {
    var module = { exports: {} }
    const React = require('react')
    const el = React.createElement

    function Logo(size) {
      return el(
        'svg',
        { width: size, height: size, viewBox: '0 0 42 42', 'aria-hidden': true },
        el('rect', { x: 1, y: 1, width: 40, height: 40, rx: 12, fill: '#2058d3' }),
        el('path', { d: 'M8 27L22 7V27Z M9 30H33V32H9Z', fill: 'white' }),
        el('path', { d: 'M25 14L34 27H25Z', fill: '#93DBFF' }),
      )
    }
    const icon = (paths, size = 18) =>
      el(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        ...paths.map((d, i) => el('path', { key: i, d })),
      )
    const I = {
      chat: [
        'M8 19H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6l-4 3z',
        'M8 11.5h.1m3.9 0h.1m3.9 0h.1',
      ],
      grid: ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
      shelf: ['M3 4h4v16H3zM10 4v16M14 5l4-1 4 15-4 1z'],
      search: ['M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0zM16 16l5 5'],
      clock: ['M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'],
      arrow: ['M5 19 18 6M6 6h12v12'],
      right: ['m9 6 6 6-6 6'],
      plus: ['M4 12h16M12 4v16'],
      doc: ['M7 3h7l4 4v14H7z', 'M14 3v4h4', 'M10 12h5', 'M10 16h5'],
      book: ['M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5z', 'M19 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z'],
      spark: [
        'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z',
        'M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z',
      ],
      plane: ['M10.5 13.5L3 11l18-8-8 18-2.5-7.5z'],
      receipt: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6'],
      cal: ['M4 6h16v14H4z', 'M8 3v4', 'M16 3v4', 'M4 10h16'],
      seal: ['M12 3a4 4 0 0 1 4 4c0 2-1.5 3-1.5 5h-5C9.5 10 8 9 8 7a4 4 0 0 1 4-4z', 'M6 16h12v3H6z', 'M5 21h14'],
      tag: ['M4 5h9l7 7-7 7H4z', 'M8.5 9.5h.01'],
      ticket: ['M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z', 'M13 7v12'],
      ext: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v6H4V6h6'],
      refresh: ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 5v6h-6'],
    }

    // ============ 首页场景入口 ============

    const CHIPS = [
      ['查制度', 'book', '住宿标准是多少？', '我去上海出差，住宿标准是多少？', '#2058d3', '#e8f0ff'],
      [
        '出差申请',
        'plane',
        '申请去深圳见客户',
        '下周二到周四从北京飞深圳拜访客户，帮我准备出差申请。',
        '#087952',
        '#e2f7eb',
      ],
      ['差旅报销', 'receipt', '报销上海出差费用', '帮我报销上周去上海的差旅费。', '#7450c6', '#f1edff'],
      ['查进度', 'clock', '我的单子谁在批？', '帮我查一下我的差旅单据，现在到谁审批了？', '#087594', '#e1f6ff'],
      [
        '费用分析',
        'doc',
        '哪些部门超预算？',
        '请分析本季度各部门的差旅开支，按超支金额排序。',
        '#a55a13',
        '#fff1df',
      ],
      [
        '做汇报',
        'spark',
        '生成一页费用简报',
        '把本季度差旅费做成给财务总监的一页 PPT，突出超支前三。',
        '#ba4153',
        '#ffebee',
      ],
    ]
    const TEXT = {
      新会话: '新建任务',
      自动化任务: '定时任务',
      默认工作区: '我的工作区',
      工作区: '最近任务',
      '描述你想要构建的内容, / 调用指令, @ 文件或对话': '描述你的任务，输入 / 调用技能，@ 引用文件',
      '发消息或创建任务, / 调用指令, @ 文件或对话': '接着说，或交代一件新的事',
    }
    const TEXT_RE = [[/^展开其余 (\d+) 个会话$/, '查看更多（$1）']]

    const CSS = `
[class*="_frame"][data-rightbar-collapsed]:not([data-sidebar-collapsed]):not([data-sidebar-drawer]){grid-template-columns:220px minmax(0,1fr) 0!important}
@media(max-width:800px){.yf-header{margin-left:42px}}
[data-approval-key] [class*="_headline"]{white-space:pre-wrap;overflow-wrap:anywhere}
[data-slot="sidebar"] [class*="_brandMark"]{height:36px!important;width:36px!important}
[data-slot="sidebar"]>[class*="_root"]{max-width:100%!important;box-sizing:border-box}
[data-side="sidebar"][class*="_handle"]{display:none!important}
[data-phase]:not([data-phase="hero"]) .yf-header{display:none}
.yf-hide,[class*="_headline"]:has(.yf-home) [class*="_titleGroup"],[data-slot="sidebar"] [class*="_panelList"],[data-slot="sidebar"] [class*="_projectRow"]{display:none!important}
body{--yf-text:#162b51;--yf-sub:#526989;--yf-border:#d8e3f2;--yf-bg:#f5f8fc;--yf-paper:white;--yf-blue:#2058d3}
body[data-ds-dark-theme]{--yf-text:#ebf2ff;--yf-sub:#b1c3e4;--yf-border:#344967;--yf-bg:#172032;--yf-paper:#202e45;--yf-blue:#92baff}
.yf-home,.yf-id,.yf-header,.yf-brand{font-family:"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;color:var(--yf-text)}
.yf-brand,.yf-header{font-size:19px;font-weight:700}
.yf-home{display:block;text-align:left;width:100%;max-width:820px;box-sizing:border-box;margin:auto;white-space:normal;letter-spacing:normal}
.yf-hello{display:flex;align-items:center;gap:16px;margin-bottom:26px}
.yf-hello b{font-size:clamp(21px,2.5vw,31px);line-height:1.45}
.yf-home small,.yf-id small{display:block;font-size:14px;color:var(--yf-sub);font-weight:400;line-height:1.6}
.yf-home .yf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:10px 0 22px}
.yf-home button,.yf-id{font:inherit;text-align:left;background:none;border:0;color:inherit;cursor:pointer}
.yf-home button:focus-visible,.yf-id:focus-visible{outline:3px solid #709cff;outline-offset:2px}
.yf-home .yf-grid button{border:1px solid var(--yf-border);background:var(--yf-paper);padding:14px 16px 12px;border-radius:14px;transition:background .15s,border .15s}
.yf-grid button:hover{background:var(--yf-bg);border-color:#7aa3f3}
.yf-grid button>span{display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px}
.yf-grid button>span>svg{margin-left:auto;color:var(--yf-sub)}
.yf-grid i{display:grid;place-items:center;width:34px;height:34px;border-radius:10px}
.yf-grid small{margin-top:6px}
.yf-result{margin:10px 0 14px;padding:14px 16px;background:var(--yf-bg);border:1px solid var(--yf-border);border-radius:12px;color:var(--yf-text);font-size:14px;display:grid;gap:7px;overflow-wrap:anywhere}
.yf-result strong{font-size:16px}.yf-result a{display:inline-flex;align-items:center;gap:8px;color:var(--yf-blue);font-weight:600;line-height:1.6;min-height:32px;width:fit-content}
.yf-result small{font-size:13px;line-height:1.65;color:var(--yf-sub)}.yf-result a:focus-visible{outline:2px solid var(--yf-blue)}
.yf-home .yf-reconnect{padding:0;color:var(--yf-blue);font-weight:600;font-size:14px}
.yf-id{display:flex;align-items:center;gap:10px;padding:12px 4px;border-top:1px solid var(--yf-border);width:100%;font-size:15px}
.yf-id small{font-size:12px}.yf-id i{font-style:normal;font-weight:600;background:#d7e6ff;color:#2058d3;display:grid;place-items:center;border-radius:50%;width:36px;height:36px}
[data-slot="sidebar"]>[class*="_root"]{background:var(--yf-bg)!important}
[data-slot="sidebar"] [class*="_newSessionRow"] button[class*="_newSession"]{background:#2058d3!important;color:white!important;border-radius:12px;min-height:44px}
[data-sidebar-workspace-header] [class*="_headerActions"]{display:none}
[data-slot="sidebar"] [class*="_brandMark"]{display:flex!important}
[data-phase="hero"] header:has(.yf-header){min-height:68px;border-bottom:1px solid var(--yf-border)}
[data-slot="sidebar"]:not(:has([class*="_sessionRow"]:not(.yf-hide))) [data-sidebar-workspace-header]{display:none}
[class*="_headline"]:has(.yf-home),[class*="_headline"]:has(.yf-home)>*{width:100%!important;max-width:none!important}
@media (max-width:800px){.yf-home .yf-grid{grid-template-columns:1fr 1fr;gap:8px}.yf-home .yf-grid button{padding:10px}.yf-grid button>span{font-size:15px;gap:6px}.yf-grid small{font-size:12px}.yf-hello{gap:10px}.yf-hello svg{width:38px;flex:none}}
@media(max-height:690px){.yf-home .yf-grid button{padding-block:7px}.yf-hello{margin-bottom:12px}.yf-grid small{margin-top:2px}.yf-home .yf-grid{margin-bottom:10px}}
`
    function ensureStyles() {
      if (document.getElementById('biu-work-brand-style')) return
      const s = document.createElement('style')
      s.id = 'biu-work-brand-style'
      s.textContent = CSS
      document.head.appendChild(s)
    }
    const api = (p) =>
      fetch('/api/yunfan' + p, { credentials: 'same-origin' })
        .then((r) => r.json())
        .catch(() => ({ ok: false }))

    function SidebarMark() {
      return Logo(35)
    }
    function SidebarName() {
      return el('span', { className: 'yf-brand' }, 'Biu-Work')
    }
    function Header() {
      return el('strong', { className: 'yf-header' }, '工作首页')
    }
    function HeroMark() {
      return el(Home)
    }
    function fillComposer(text) {
      const ed = document.querySelector(
        '[data-content-phase="hero"] [data-composer-seat] [contenteditable="true"], [data-content-phase="hero"] [data-composer-seat] textarea',
      )
      if (!ed || ed.disabled) return
      ed.focus()
      if (ed.tagName === 'TEXTAREA') {
        const value = ed.value.trim() ? ed.value + '\n' + text : text
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ed, value)
        ed.dispatchEvent(new Event('input', { bubbles: true }))
      } else {
        const range = document.createRange()
        range.selectNodeContents(ed)
        range.collapse(false)
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        document.execCommand('insertText', false, (ed.innerText.trim() ? '\n' : '') + text)
      }
    }

    const pending = new Set()
    let request
    function reload() {
      if (!request)
        request = api('/me')
          .then((v) => {
            for (const c of pending) c.setState(v)
          })
          .finally(() => {
            request = null
          })
    }
    class Connected extends React.Component {
      state = { ok: null }
      componentDidMount() {
        pending.add(this)
        reload()
        window.addEventListener('focus', reload)
      }
      componentWillUnmount() {
        pending.delete(this)
        window.removeEventListener('focus', reload)
      }
    }
    class Identity extends Connected {
      render() {
        const { ok, me } = this.state
        return el(
          'button',
          { className: 'yf-id', type: 'button', onClick: reload, title: '重新连接 OA' },
          el('i', null, ok ? me.姓名[0] : '帆'),
          el(
            'span',
            null,
            ok ? me.姓名 : 'Biu-Work',
            el('small', null, ok ? me.部门 + ' · ' + me.职级 : ok === null ? '正在连接…' : '重新连接 OA'),
          ),
        )
      }
    }
    class Home extends Connected {
      render() {
        const { ok, me, preview } = this.state
        return el(
          'span',
          { className: 'yf-home' },
          el(
            'span',
            { className: 'yf-hello' },
            Logo(54),
            el(
              'span',
              null,
              el('b', { role: 'heading', 'aria-level': 1 }, (ok ? me.姓名 : '你好') + '，今天想办什么事？'),
              el(
                'small',
                null,
                ok
                  ? '试试说“帮我报销上周去上海的差旅费”'
                  : ok === null
                    ? '正在读取本人身份…'
                    : preview
                      ? '本机预览 · 在项目终端运行 ./配置Biu-Work 后重启'
                      : el(
                          'button',
                          { type: 'button', onClick: reload, className: 'yf-reconnect' },
                          '重新连接 OA',
                        ),
              ),
            ),
          ),
          el('small', null, '常用任务'),
          el(
            'span',
            { className: 'yf-grid' },
            CHIPS.map(([label, ic, hint, text, color, background]) =>
              el(
                'button',
                { key: ic, type: 'button', 'aria-label': label, title: text, onClick: () => fillComposer(text) },
                el(
                  'span',
                  null,
                  el('i', { style: { color, background } }, icon(I[ic], 20)),
                  label,
                  icon(I.right, 16),
                ),
                el('small', null, hint),
              ),
            ),
          ),
        )
      }
    }
    const IdentitySlot = () => el(Identity)
    class Result extends React.Component {
      state = {}
      componentDidMount() {
        const { session, seq } = this.props
        api('/turn?session=' + encodeURIComponent(session) + '&seq=' + seq).then((info) => this.setState(info))
      }
      render() {
        const { files = [], status: s } = this.state
        if (!files.length && !s) return null
        return el(
          'section',
          { className: 'yf-result', 'aria-label': '办理结果' },
          s
            ? el(
                React.Fragment,
                null,
                el(
                  'strong',
                  null,
                  s.status +
                    '　' +
                    s.id +
                    (Number.isFinite(s.amount) ? '　¥' + s.amount.toLocaleString('zh-CN') : ''),
                ),
                s.waiting ? el('span', null, '正在等' + s.waiting + '审批') : null,
                s.reason ? el('span', null, '驳回意见　' + s.reason) : null,
                s.chain.length ? el('small', null, s.chain.join(' → ')) : null,
                s.url
                  ? el(
                      'a',
                      { href: s.url, target: '_blank', rel: 'noopener noreferrer' },
                      icon(I.ext),
                      '查看 OA 单据',
                    )
                  : null,
              )
            : null,
          ...files.map((x) =>
            el('a', { key: x.link, href: x.link, download: x.name }, icon(I.doc), '下载 ' + x.name),
          ),
        )
      }
    }
    const ResultSlot = ({ sessionId, turn }) =>
      turn?.end ? el(Result, { key: sessionId + turn.end.seq, session: sessionId, seq: turn.end.seq }) : null
    function retext(root) {
      for (const scope of root.querySelectorAll(
        '[data-slot="sidebar.session.action"], [data-sidebar-workspace-header], [class*="_panelTitle"], [class*="_sessionOverflowButton"], [class*="_workspaceLabel"], [data-composer-placeholder]',
      )) {
        const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
        let n
        while ((n = w.nextNode())) {
          const v = n.nodeValue.trim()
          if (!v) continue
          if (Object.hasOwn(TEXT, v)) {
            n.nodeValue = n.nodeValue.replace(v, TEXT[v])
            continue
          }
          for (const [re, to] of TEXT_RE) if (re.test(v)) n.nodeValue = n.nodeValue.replace(v, v.replace(re, to))
        }
      }
      root.querySelectorAll('[placeholder],[data-placeholder],[aria-placeholder]').forEach((e) =>
        ['placeholder', 'data-placeholder', 'aria-placeholder'].forEach((a) => {
          const v = e.getAttribute(a)
          if (v && Object.hasOwn(TEXT, v)) e.setAttribute(a, TEXT[v])
        }),
      )
      root.querySelectorAll('[class*="_panelTitle"]').forEach((t) => {
        if (['插件', '更多'].includes(t.textContent.trim())) {
          const r = t.closest('[class*="_panelEntry"]') || t.closest('button')
          if (r) r.classList.add('yf-hide')
        }
      })
      root.querySelectorAll('[class*="_sessionRow"]').forEach((r) => {
        const t = r.querySelector('[class*="_title"]')
        r.classList.toggle('yf-hide', !!t && ['新建任务', '新会话'].includes(t.textContent.trim()))
      })
      root.querySelectorAll('[class*="_heroWorkspaceRow"] [class*="_seatLabel"]').forEach((t) => {
        const a = t.closest('[class*="_menuAnchor"]')
        if (a) a.classList.add('yf-hide')
      })
      if (document.title !== 'Biu-Work') document.title = 'Biu-Work'
    }
    let observer = null
    function startRetext() {
      if (observer || typeof MutationObserver === 'undefined') return
      let pending = false
      const run = () => {
        pending = false
        try {
          retext(document.body)
        } catch {}
      }
      observer = new MutationObserver(() => {
        if (!pending) {
          pending = true
          requestAnimationFrame(run)
        }
      })
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder', 'data-placeholder', 'aria-placeholder'],
      })
      run()
    }

    const inject = ['slots']
    function apply(ctx) {
      ensureStyles()
      startRetext()
      const safe = (fn) => {
        try {
          fn()
        } catch (e) {
          console.warn('[biu-work-brand]', e)
        }
      }
      const reg = (slot, spec, C) =>
        safe(() => ctx.slots.inject(slot, () => ctx.slots.register(Object.assign({ name: slot }, spec), C)))
      reg('sidebar.brand.mark', {}, SidebarMark)
      reg('sidebar.brand.name', {}, SidebarName)
      reg('conversation.hero.brand.mark', {}, HeroMark)
      reg('conversation.header.leading', {}, Header)
      reg('sidebar.footer.action', { id: 'biu-work-identity', order: 1 }, IdentitySlot)
      reg('conversation.chat.turnTail', { id: 'biu-work-result', order: -10 }, ResultSlot)
      ctx.effect &&
        ctx.effect(
          () => () => {
            if (observer) {
              observer.disconnect()
              observer = null
            }
            document.getElementById('biu-work-brand-style')?.remove()
          },
          'biu-work-brand: retext',
        )
    }
    module.exports.apply = apply
    module.exports.inject = inject
    return module.exports
  },
})
