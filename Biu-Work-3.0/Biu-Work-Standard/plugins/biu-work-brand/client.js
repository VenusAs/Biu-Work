/**
 * Biu-Work 前端（dsh 0.3.0-rc.1 client 插件；纯 JS、无打包；React 经 require 取得）
 * slot 组件里不能用 hooks（壳把 slot 当普通函数调用），有状态的部分写成 class 组件。
 */
window.__ModuleLoader__.load({
  id: "dsh-biu-work-brand",
  factory: (require) => {
    var module = { exports: {} };
    const React = require("react");
    const el = React.createElement;

    let gid = 0;

    // ============ 品牌标志（蓝色圆形 + 双帆 + 船身）============
    function Logo(size) {
      const id = "yfg" + (++gid);
      return el("svg", { width: size, height: size, viewBox: "0 0 48 48", className: "yf-mark", "aria-hidden": true },
        el("defs", null, el("linearGradient", { id, x1: 0, y1: 0, x2: 1, y2: 1 },
          el("stop", { offset: "0", stopColor: "#b9d9ff" }), el("stop", { offset: ".55", stopColor: "#528fff" }), el("stop", { offset: "1", stopColor: "#3c58de" }))),
        el("rect", { x: 1, y: 1, width: 46, height: 46, rx: 23, fill: `url(#${id})` }),
        el("path", { d: "M23.5 9.5C17.3 15.6 13.6 23.2 13 32.5h10.5z", fill: "#fff" }),
        el("path", { d: "M26 13c5.3 4.3 8.4 10.9 9 19.5h-9z", fill: "#fff", opacity: 0.78 }),
        el("path", { d: "M12.5 35.5h23c-1.6 2.6-4.6 4-8 4h-7c-3.4 0-6.4-1.4-8-4z", fill: "#fff" }));
    }
    const icon = (paths, size = 18) => el("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
      ...paths.map((d, i) => el("path", { key: i, d })));
    const I = {
      chat: ["M8 19H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6l-4 3z","M8 11.5h.1m3.9 0h.1m3.9 0h.1"],
      plug: ["M14 3v5m5-5v5M11 8h11v2a5.5 5.5 0 0 1-11 0z","M16.5 15.5V18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-3M2 10h6v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM5 10V6"],
      mail:["M3 5h18v14H3zM3 6l9 7 9-7"],
      folder:["M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v10H3z"],
      people:["M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0zM2 20a6 6 0 0 1 12 0M16 5a4 4 0 0 1 0 7M17 15q5 0 5 5"],
      meeting:["M3 5h18v13H3zM12 18v3M8 21h8M7 10h10M7 14h6"],
      tools:["M21 7l-4 4-4-4 4-4a6 6 0 0 0-8 7L3 16a3 3 0 0 0 4 4l6-6a6 6 0 0 0 8-7z"],
      bag:["M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4"],
      grid: ["M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
      shelf: ["M3 4h4v16H3zM10 4v16M14 5l4-1 4 15-4 1z"],
      search: ["M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0zM16 16l5 5"],
      clock: ["M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2"],
      arrow: ["M5 19 18 6M6 6h12v12"],
      right: ["m9 6 6 6-6 6"],
      plus: ["M4 12h16M12 4v16"],
      doc: ["M7 3h7l4 4v14H7z", "M14 3v4h4", "M10 12h5", "M10 16h5"],
      book: ["M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5z", "M19 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"],
      spark: ["M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z", "M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"],
      plane: ["M10.5 13.5L3 11l18-8-8 18-2.5-7.5z"],
      receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6", "M9 12h6"],
      cal: ["M4 6h16v14H4z", "M8 3v4", "M16 3v4", "M4 10h16"],
      seal: ["M12 3a4 4 0 0 1 4 4c0 2-1.5 3-1.5 5h-5C9.5 10 8 9 8 7a4 4 0 0 1 4-4z", "M6 16h12v3H6z", "M5 21h14"],
      tag: ["M4 5h9l7 7-7 7H4z", "M8.5 9.5h.01"],
      ticket: ["M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z", "M13 7v12"],
      ext: ["M14 4h6v6", "M20 4l-9 9", "M18 14v6H4V6h6"],
      refresh: ["M20 11a8 8 0 1 0-2.3 5.7", "M20 5v6h-6"],
    };

    // ============ 首页场景入口 ============
    const CHIPS = [
      ["查制度", "book", "一线城市住宿标准是多少？"],
      ["差旅报销", "receipt", "帮我把上周上海出差报了。"],
      ["出差申请", "plane", "下周二到周四去深圳见客户谈续约，出差的事帮我都搞定。"],
      ["请假调休", "cal", "我想下周五请一天年假，帮我看看够不够、怎么提。"],
      ["费用分析", "doc", "三季度哪些部门差旅超支了？各超了多少？"],
      ["汇报 PPT", "spark", "把三季度差旅费用统计做成给财务总监的一页 PPT，标出超支最多的 3 个部门。"],
      ["合同用印", "seal", "我要给一份 120 万的合同盖章，需要准备什么、走什么流程？"],
    ];

    // 只替换“整段就是这些字”的界面文字，不碰对话内容
    const TEXT = {
      "新会话": "新建任务",
      "自动化任务": "定时任务",
      "搜索自动化任务": "搜索定时任务",
      "新建自动化任务": "新建定时任务",
      "没有已开启的自动化任务": "暂无已开启的定时任务",
      "默认工作区": "我的工作区",
      "工作区": "最近任务",
      "描述你想要构建的内容, / 调用指令, @ 文件或对话": "描述你的任务，输入 / 调用技能，@ 引用文件",
      "发消息或创建任务, / 调用指令, @ 文件或对话": "接着说，或交代一件新的事",
    };
    const TEXT_RE = [[/^展开其余 (\d+) 个会话$/, "查看更多（$1）"]];

    const CSS = `
body{
  --yf-ink:#11172b;--yf-sub:#626b7f;--yf-faint:#80899b;--yf-line:#e7e9f0;--yf-hover:#f1f4fa;--yf-active:#eaf0ff;
  --yf-blue:#396ee6;--yf-paper:#fff;--yf-bg:#f8f9fc;--yf-solid:#10162c;--yf-inverse:white;
  --yf-shadow:0 2px 5px #131d3806,0 6px 18px #131d3805;
  font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;
}
body[data-ds-dark-theme]{
  --yf-ink:#f0f3fc;--yf-sub:#b6bdd0;--yf-faint:#98a2ba;--yf-line:#343948;--yf-hover:#303647;--yf-active:#273959;
  --yf-blue:#8ab1ff;--yf-paper:#202431;--yf-bg:#181b25;--yf-solid:#d7e3ff;--yf-inverse:#121a2f;
}
.yf-hide,[class*="_moreAnchor"],[class*="_headline"]:has(.yf-home) [class*="_titleGroup"]{display:none!important}
:is(.yf-home,.yf-rail,.yf-actions) button,.yf-id{
  color:inherit;background:none;border:0;padding:0;cursor:pointer;font:inherit;letter-spacing:normal;
  transition:background .16s,color .16s,box-shadow .16s,transform .16s
}
:is(.yf-page,.yf-home,.yf-rail,.yf-actions) button:focus-visible,.yf-id:focus-visible{outline:2px solid var(--yf-blue);outline-offset:2px}
.yf-mark{flex:none;filter:drop-shadow(0 3px 5px #3674e51c)}
/* 侧栏保留宿主的收起、抽屉、窗口拖动和账号菜单 */
[class*="_sidebarCol"]{background:var(--yf-paper)!important;border-right:1px solid var(--yf-line)!important}
[data-slot="sidebar"]>[class*="_root"]{background:var(--yf-paper)!important;color:var(--yf-ink);--rail:60px;--strip:0px}
[data-slot="sidebar"]>[class*="_root"]:has(>[class*="_topStrip"]){--strip:40px}
[data-slot="sidebar"]>[class*="_root"]:has([data-sidebar-scrollport]){
  position:relative;padding:6px 11px 10px calc(var(--rail) + 11px);
  background:linear-gradient(90deg,var(--yf-bg) calc(var(--rail) - 1px),var(--yf-line) var(--rail),var(--yf-paper) var(--rail))!important
}
[data-slot="sidebar"] [class*="_topStrip"]{margin-left:calc(-1 * var(--rail) - 11px)}
[data-sidebar-scrollport] [class*="_panelEntry"] [class*="_panelTrailing"],
[data-sidebar-scrollport] [class*="_panelUnpin"],[data-sidebar-scrollport] [class*="_projectRow"],
[data-slot="sidebar"] [class*="_brandMark"],[data-slot="sidebar"] [class*="_newSessionShortcut"]{display:none!important}
[data-slot="sidebar"] [class*="_logoRow"]:has(.yf-brand){height:62px;padding:0 0 0 7px}
.yf-brand{font-size:16px;font-weight:620;letter-spacing:0;color:var(--yf-ink)}
[data-slot="sidebar"] [class*="_newSessionRow"]:has([class*="_wide"]){margin:0 3px 9px}
[data-slot="sidebar"] button[class*="_newSession"]:has([class*="_wide"]){
  height:38px;border:none;border-radius:24px;background:var(--yf-solid)!important;color:var(--yf-inverse);box-shadow:0 2px 5px #0c14301c
}
[data-slot="sidebar"] button[class*="_newSession"]:hover{filter:brightness(1.35)}
[data-slot="sidebar"] [class*="_newSessionContent"]{gap:8px}
[data-slot="sidebar"] [class*="_newSessionContent"]:has([class*="_wide"]) svg{display:none}
[data-slot="sidebar"] [class*="_newSessionContent"]:has([class*="_wide"])::before{content:"+";font:400 18px/1 system-ui}
[data-sidebar-scrollport] [class*="_panelList"]{gap:3px;margin-bottom:10px}
[data-sidebar-scrollport] [class*="_panelList"]::before{content:"常用功能";font-size:12px;color:var(--yf-faint);padding:4px 8px 6px}
[data-sidebar-scrollport] button[class*="_panelRow"]{height:38px;padding:0 5px;gap:10px;border-radius:12px;color:var(--yf-ink);font-size:13px}
[data-sidebar-scrollport] [class*="_panelTitle"]{font-weight:480;font-size:13.5px}
[data-sidebar-scrollport] [class*="_panelGlyph"],.yf-symbol,.yf-ric{
  flex:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:8px;
  color:var(--tint,#3973dd);background:color-mix(in srgb,currentColor 11%,var(--yf-paper))
}
[data-sidebar-scrollport] [class*="_panelGlyph"] svg{width:15px;height:15px;color:inherit}
[data-sidebar-scrollport] [aria-label="资料库"],.yf-receipt{--tint:#db893b}
[data-sidebar-scrollport] [aria-label="技能"],.yf-doc{--tint:#8863e0}
[data-sidebar-scrollport] [aria-label="自动化任务"],.yf-spark{--tint:#199c84}
[data-sidebar-scrollport] [class*="_panelEntryActive"] button,[data-sidebar-scrollport] [aria-current="page"],[data-sidebar-scrollport] [aria-selected=true]{background:var(--yf-active)!important}
[data-sidebar-workspace-header]{border-top:1px solid var(--yf-line);margin:2px 5px 5px!important;padding:9px 0 0 3px!important;height:44px!important;width:auto!important}
[data-sidebar-workspace-header] [class*="_sectionLabel"]{font-size:12px;font-weight:400;color:var(--yf-faint)}
[data-sidebar-workspace-header] [class*="_headerActions"]{display:none}
[data-sidebar-scrollport] [class*="_sessionRow"]{height:36px;padding-left:6px;border-radius:10px}
[data-sidebar-scrollport] [class*="_sessionRow"] [class*="_slot"]:not(:has(svg,img)){display:none}
[data-sidebar-scrollport] [class*="_sessionRow"] [class*="_title"]{font-size:13px;color:var(--yf-ink)}
[data-sidebar-scrollport] [class*="_timestamp"]{font-size:11px;color:var(--yf-faint)}
.yf-rail,.yf-id{display:none}
[data-slot="sidebar"]>[class*="_root"]:has([data-sidebar-scrollport]) .yf-rail{
  display:flex;position:absolute;top:calc(17px + var(--strip));left:0;bottom:70px;width:var(--rail);
  align-items:center;flex-direction:column;gap:11px;overflow:auto;scrollbar-width:none;z-index:2;color:var(--yf-sub)
}
.yf-rail .yf-mark{margin-bottom:5px}
.yf-rail .yf-tool{width:37px;height:37px;flex:none;border-radius:50%;display:grid;place-items:center}

body:has([data-conversation-content]) .yf-rail .yf-chat:not(:hover){color:var(--yf-inverse);background:var(--yf-solid);box-shadow:0 3px 7px #0d19301a}
.yf-rule{height:1px;width:22px;background:var(--yf-line);flex:none}
[data-slot="sidebar"]>[class*="_root"]:has([data-sidebar-scrollport]) .yf-id{
  display:flex;width:100%;align-items:center;gap:10px;text-align:left;padding:16px 6px 9px;
  border-top:1px solid var(--yf-line);color:var(--yf-faint);min-width:0
}
.yf-id:hover .yf-idt b{color:var(--yf-blue)}
.yf-av{display:grid;place-items:center;width:33px;height:33px;border-radius:50%;position:relative;color:#365caa;background:#e3ebff;font-size:14px;font-weight:600}
.yf-av i{position:absolute;bottom:-1px;right:-1px;width:10px;height:10px;border-radius:50%;background:#32bc8b;border:2px solid var(--yf-paper)}
.yf-idt{display:grid;flex:1;min-width:0;line-height:1.55;font-size:12px}
.yf-idt b,.yf-idt span,.yf-detail{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.yf-idt b{font-size:14px;color:var(--yf-ink);font-weight:550}
[data-slot="sidebar"]:has([data-sidebar-scrollport]) [class*="_triggerRow"]{
  /* 旧版热更新后宿主可能保留上一版写入的内联坐标。 */
  position:absolute!important;inset:auto auto 17px 9px!important;width:42px!important;height:38px!important;z-index:2;padding:0;margin:0
}
[data-slot="sidebar"]:has([data-sidebar-scrollport]) [data-slot="settings.launcher"] button[aria-label="账号菜单"]{
  width:38px;height:38px;padding:0;display:grid;place-items:center;border-radius:50%;color:var(--yf-sub)
}
[data-slot="sidebar"]:has([data-sidebar-scrollport]) [data-slot="settings.launcher"] button[aria-label="账号菜单"]>*{display:none}
[data-slot="sidebar"]:has([data-sidebar-scrollport]) [data-slot="settings.launcher"] button[aria-label="账号菜单"]::before{
  content:"";width:20px;height:20px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.6' stroke-linejoin='round'%3E%3Cpath d='m10 2h4l.7 2.5 2 .97 2.5-.7 2 3.5-1.8 2v3.5l1.8 2-2 3.5-2.5-.7-2 .97L14 22h-4l-.7-2.5-2-.97-2.5.7-2-3.5 1.8-2v-3.5l-1.8-2 2-3.5 2.5.7 2-.97z'/%3E%3Ccircle cx='12' cy='12' r='3.5'/%3E%3C/svg%3E") center/contain no-repeat
}

/* 仅在空白对话中显示工作台；消息、审批和文件选择仍走原生视图 */
.yf-bar{display:none}
[data-phase="hero"]{container:yf-main / inline-size}
[data-phase="hero"] header:has(.yf-bar){
  grid-template-columns:minmax(0,1fr) 28px;align-items:center;gap:12px;
  padding:0 21px 0 23px;min-height:66px;background:var(--yf-paper)
}
[data-phase="hero"] [data-conversation-header-leading]:has(.yf-bar){padding-left:var(--dsh-frame-leading-clearance,0px);-webkit-app-region:drag}
[data-phase="hero"] .yf-bar{display:flex;align-items:center;gap:9px;width:100%;color:var(--yf-ink)}
.yf-bar strong{font-size:16px;font-weight:640;white-space:nowrap}
.yf-bar>span{font-size:11px;line-height:18px;padding:0 5px;border-radius:6px;color:var(--yf-sub);border:1px solid var(--yf-line);background:var(--yf-bg)}
.yf-actions{margin-left:auto;display:flex;gap:10px;-webkit-app-region:no-drag}
.yf-actions button,.yf-shortcuts button{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:99px;
  border:1px solid var(--yf-line);background:var(--yf-paper);padding:0 14px;
  height:34px;font-size:13px;white-space:nowrap;box-shadow:var(--yf-shadow)
}
.yf-actions button:last-child{background:var(--yf-solid);color:var(--yf-inverse);border-color:transparent}
.yf-actions button:hover,.yf-shortcuts button:hover,.yf-cards>.yf-progress:hover{transform:translateY(-2px);box-shadow:0 6px 16px #26396515}
[data-content-phase="hero"]:has(.yf-home){
  margin:0 16px 14px;border-radius:19px;background:linear-gradient(165deg,var(--yf-bg) 65%,color-mix(in srgb,var(--yf-bg) 94%,#91acdf));
  --dsh-composer-card-max-width:770px;--dsh-composer-side-clearance:20px
}
[data-content-phase="hero"]:has(.yf-home) [data-conversation-scroll]{justify-content:flex-start;scrollbar-gutter:auto}
[data-content-phase="hero"]:has(.yf-home) [data-composer-seat]{flex:1 0 auto}
[data-content-phase="hero"] [class*="_composerHero"]:has(.yf-home){flex:1 0 auto;gap:0;padding:0 0 18px;width:min(810px,100%);min-width:0}
[class*="_composerHero"]>[class*="_root"]:has(.yf-home){flex:1 0 auto;height:auto;padding:26px 32px}
[class*="_composerHero"] [class*="_stack"]:has(.yf-home){gap:0;max-width:710px}
[class*="_fishHitbox"]:has(.yf-home){width:100%;cursor:default}
.yf-home{display:block;width:100%;line-height:1.5;font-weight:400;color:var(--yf-ink);font-size:14px;letter-spacing:normal}
.yf-welcome{display:flex;flex-direction:column;align-items:center;margin-bottom:clamp(35px,7vh,78px);text-align:center}
.yf-welcome strong{margin:18px 0 7px;font-size:clamp(25px,2.3vw,31px);line-height:1.35;letter-spacing:-.5px;font-weight:600}
.yf-welcome>span{color:var(--yf-sub);font-size:15px}
.yf-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px}
.yf-cards>span,.yf-cards>.yf-progress{
  min-height:163px;box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;position:relative;overflow:hidden;
  padding:17px 17px 13px;background:var(--yf-paper);border:1px solid var(--yf-line);border-radius:17px;box-shadow:0 2px 4px #1e284404;text-align:left
}
.yf-cards>.yf-progress{background:radial-gradient(ellipse at 95% 110%,#3e63b2,transparent 68%),linear-gradient(130deg,#252e4a,#11172c 70%);color:white;border-color:transparent}
.yf-waves{position:absolute;bottom:-2px;left:0;width:100%;height:57px;pointer-events:none}
.yf-cap{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:550;height:21px}
.yf-progress .yf-cap svg:last-child,.yf-cap button{margin-left:auto}
.yf-number{display:flex;align-items:baseline;gap:7px;margin-top:9px;font-size:13px}
.yf-number b{font-size:32px;font-weight:540;line-height:1.35}
.yf-detail{font-size:12px;color:#d0dcf7;z-index:1}
.yf-forms .yf-cap{margin-bottom:7px}
.yf-forms button{display:flex;flex:1;align-items:center;gap:9px;font-size:13px;padding:3px 6px;margin:0 -6px;border-radius:8px}
.yf-forms button>svg{margin-left:auto;color:var(--yf-faint)}
.yf-forms .yf-symbol{background:none;color:var(--yf-sub);width:16px;height:18px}
.yf-cap button{display:grid;place-items:center;border-radius:50%;width:27px;height:27px;margin-right:-5px;color:var(--yf-sub)}
.yf-cap button:hover,.yf-forms button:hover{background:var(--yf-hover)}
.yf-ask .yf-cap>svg{color:var(--yf-blue)}
.yf-ask .yf-suggestion{display:flex;flex-direction:column;flex:1;gap:10px;align-items:flex-start;text-align:left;font-size:14px;line-height:1.65;margin-top:13px}
.yf-suggestion span:last-child{display:flex;align-items:center;gap:4px;margin-top:auto;color:var(--yf-sub);font-size:12px}
.yf-suggestion:hover,.yf-suggestion:hover span:last-child{color:var(--yf-blue)}
.yf-shortcuts{display:flex;justify-content:space-between;gap:12px;margin-top:20px}
.yf-shortcuts button{height:46px;flex:1;gap:9px;color:var(--yf-sub);font-size:14px;padding:0 9px}
.yf-shortcuts button:hover{color:var(--yf-ink)}
.yf-shortcuts .yf-symbol{width:26px;height:26px;border-radius:50%}
[class*="_composerHero"]:has(.yf-home) [class*="_heroWorkspaceRow"]{margin:0 0 8px;color:var(--yf-sub)}
[class*="_composerHero"]:has(.yf-home)::after{content:"AI 生成的内容请仔细核对，提交或撤回申请前需要你确认。";color:var(--yf-faint);font-size:12px;text-align:center;margin:17px 15px 0}
[data-composer-seat] [class*="_card"]:has([class*="_grow"]){
  border-radius:23px;background:var(--yf-paper);padding:13px 6px 4px;box-shadow:0 0 0 1px var(--yf-line),0 5px 24px #14234308,0 1px 4px #14234305
}
[data-composer-seat] [class*="_card"]:has([class*="_grow"]):focus-within{box-shadow:0 0 0 1px color-mix(in srgb,var(--yf-line) 72%,#80a6ed),0 6px 25px #356cf00d}
[data-composer-seat] button[aria-label="发送消息"]{
  background:var(--yf-solid)!important;color:var(--yf-inverse)!important;border-radius:30px;width:78px;gap:5px;opacity:1;display:inline-flex;align-items:center;justify-content:center
}
[data-composer-seat] button[aria-label="发送消息"]::after{content:"发送";font-size:13px}
[data-composer-seat] button[aria-label="发送消息"]:disabled{opacity:.75}
[data-composer-seat] [data-composer-placeholder]{color:var(--yf-faint)}
@container yf-main (max-width:760px){
  .yf-cards{gap:10px}
  .yf-cards>span,.yf-cards>.yf-progress{padding:14px}
  .yf-shortcuts{gap:8px}
  .yf-shortcuts button{font-size:13px;gap:6px}
  [class*="_composerHero"]>[class*="_root"]:has(.yf-home){padding:24px 17px}
  [data-content-phase="hero"]:has(.yf-home){margin:0 6px 6px}
}
@container yf-main (max-width:600px){
  .yf-welcome{margin-bottom:24px}
  .yf-welcome strong{font-size:22px;margin-top:12px}
  .yf-welcome>span{font-size:13px}
  .yf-cards{grid-template-columns:1fr 1fr}
  .yf-cards>.yf-ask{grid-column:1/-1;min-height:0}
  .yf-ask .yf-suggestion{font-size:13px;margin-top:6px}
  .yf-suggestion span:last-child,.yf-actions button:first-child,.yf-bar>span{display:none}
  .yf-shortcuts{display:grid;grid-template-columns:1fr 1fr;margin-top:12px}
  .yf-shortcuts button{height:38px}
  [data-composer-seat] button[aria-label="发送消息"]{width:32px}
  [data-composer-seat] button[aria-label="发送消息"]::after{display:none}
  [data-phase="hero"] header:has(.yf-bar){padding:0 10px;gap:5px}
  .yf-actions button{height:30px;font-size:12px;padding:0 9px}
}
@container yf-main (max-width:390px){
  .yf-actions{display:none}
  .yf-cards>span,.yf-cards>.yf-progress{padding:11px}
  .yf-number{font-size:12px;gap:4px}
}
@media(max-height:750px) and (min-width:768px){
  .yf-welcome{margin-bottom:26px}
  .yf-welcome strong{margin:10px 0 4px;font-size:26px}
  .yf-welcome svg{width:44px;height:44px}
  .yf-shortcuts{margin-top:14px}
  [class*="_composerHero"]>[class*="_root"]:has(.yf-home){padding-block:18px}
}
@media(prefers-reduced-motion:reduce){.yf-home button,.yf-actions button{transition:none!important;transform:none!important}}

[data-phase="hero"] header:has(.yf-bar) [class*="_titleRow"]{padding-inline-start:0}
[data-phase="hero"] [data-conversation-header-corner]{margin:0}
[data-slot="sidebar"] [class*="_panelEntry"]:has(button[aria-label="插件"]){display:none}
@media(max-height:675px){
  [data-phase="hero"] header:has(.yf-bar){min-height:52px}
  .yf-welcome{margin-bottom:16px}
  .yf-welcome svg{width:34px;height:34px}
  .yf-welcome strong{margin:7px 0 2px;font-size:22px}
  .yf-welcome>span{display:none}
  [class*="_composerHero"]>[class*="_root"]:has(.yf-home){padding-block:14px}
  .yf-shortcuts{margin-top:10px}
  .yf-shortcuts button{height:37px}
}
@container yf-main (max-width:440px){
  .yf-cards>.yf-progress,.yf-cards>.yf-forms{padding:12px}
  .yf-shortcuts button{font-size:12px}
}

.yf-cards>*,.yf-rail button,.yf-actions button,.yf-shortcuts button,.yf-symbol,.yf-av,.yf-av i,.yf-btn,.yf-st,.yf-pill,[data-slot="sidebar"] button[class*="_newSession"],[data-composer-seat] [class*="_card"]{corner-shape:round}
[data-sidebar-workspace-header]{border-radius:0!important}
[data-slot="sidebar"] [class*="_scrollFade"]{display:none}
.yf-rail .yf-tool:hover{background:var(--yf-line);color:var(--yf-ink)}
[data-slot="sidebar"] [class*="_triggerRow"] [aria-haspopup]:hover{background:var(--yf-hover)}
[data-slot="sidebar"] [class*="_triggerRow"] [aria-haspopup]{corner-shape:round}
/* ---------- 页面 ---------- */
.yf-page{height:100%;overflow:auto;padding:max(26px,var(--dsh-frame-top-clearance,0px)) clamp(16px,3vw,44px) 40px;container:yf-page / inline-size;box-sizing:border-box;background:var(--yf-paper);color:var(--yf-ink)}
.yf-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:18px}
.yf-head h1{font-size:21px;font-weight:700;margin:0;display:flex;align-items:baseline;gap:22px}
.yf-head h1 span{font-size:21px;font-weight:600;color:var(--yf-faint)}
.yf-head p{margin:6px 0 0;color:var(--yf-sub);font-size:13px}
.yf-acts{display:flex;gap:10px;flex:none;align-items:center}
.yf-btn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border-radius:24px;border:1px solid var(--yf-line);background:var(--yf-paper);color:var(--yf-ink);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.yf-btn:hover{background:var(--yf-hover)}
.yf-btn.pri{background:var(--yf-ink);border-color:var(--yf-ink);color:var(--yf-paper)}
.yf-btn.pri:hover{filter:brightness(1.3)}
.yf-tabs{display:flex;gap:8px;margin-bottom:18px}
.yf-tab{height:34px;padding:0 14px;font-size:15px;color:var(--yf-sub);cursor:pointer;border-radius:9px;border:0;background:none;font-family:inherit}
.yf-tab:hover{background:var(--yf-hover)}
.yf-tab.on{color:var(--yf-ink);font-weight:600;background:var(--yf-active)}
.yf-tab i{font-style:normal;margin-left:2px}
.yf-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,390px),1fr));gap:14px}
.yf-row{border:1px solid var(--yf-line);border-radius:16px;padding:18px 20px 14px;cursor:pointer;background:var(--yf-paper);transition:box-shadow .15s}
.yf-row:hover{box-shadow:0 6px 20px rgba(0,0,0,.06)}
.yf-r1{display:flex;align-items:center;gap:10px;justify-content:space-between}
.yf-rt{font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.yf-rd{font-size:14px;color:var(--yf-sub);margin:8px 0 12px;line-height:1.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.yf-r3{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--yf-line);padding-top:10px;font-size:13.5px;color:var(--yf-faint)}
.yf-r3 b{color:var(--yf-ink);font-weight:600;font-variant-numeric:tabular-nums}
.yf-st{flex:none;display:inline-block;padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:500}
.yf-st.s1{background:#FFF4E5;color:#B45309}.yf-st.s2{background:#E7F8F0;color:#047857}.yf-st.s3{background:#FDECEC;color:#B91C1C}.yf-st.s4{background:#F1F1F3;color:#6E6E73}
.yf-empty{padding:70px 0;text-align:center;color:var(--yf-faint);font-size:14px}
.yf-kb{display:grid;grid-template-columns:minmax(145px,21%) minmax(180px,30%) 1fr;border:1px solid var(--yf-line);border-radius:16px;overflow:hidden;height:calc(100% - 70px);min-height:420px}
.yf-col{overflow:auto;background:var(--yf-paper);border-right:1px solid var(--yf-line)}
.yf-col:last-child{border-right:0;background:var(--yf-bg)}
.yf-ch{padding:12px 16px;font-size:12.5px;color:var(--yf-faint);border-bottom:1px solid var(--yf-line);position:sticky;top:0;background:inherit;z-index:1}
.yf-li{margin:4px 8px;padding:9px 10px;font-size:14px;cursor:pointer;display:flex;justify-content:space-between;gap:8px;align-items:center;border-radius:9px}
.yf-li:hover{background:var(--yf-hover)}
.yf-li.on{background:var(--yf-active);font-weight:600}
.yf-li em{font-style:normal;font-size:12.5px;color:var(--yf-faint);font-weight:400}
.yf-li.arch{color:var(--yf-faint)}
.yf-chunk{margin:12px 14px;padding:14px 16px;background:var(--yf-paper);border:1px solid var(--yf-line);border-radius:12px}
.yf-reading{font-size:14px;line-height:1.85;overflow-wrap:anywhere;color:var(--yf-ink)}
.yf-doc-title{display:block;font-size:16px;margin:14px 0 8px;line-height:1.6}
.yf-doc-title:first-child{margin-top:0}
.yf-reading p{margin:10px 0}
.yf-reading p:last-child{margin-bottom:0}
.yf-meta{font-size:13px;line-height:1.85;color:var(--yf-sub);padding-left:12px;border-left:2px solid var(--yf-active)}
.yf-table{overflow:auto;margin:12px 0}
.yf-table table{border-collapse:collapse;width:100%;font-size:13px;text-align:left}
.yf-table th{background:var(--yf-hover)}
.yf-table :is(td,th){min-width:68px;border:1px solid var(--yf-line);padding:6px}
.yf-chunk h4{margin:0 0 8px;font-size:12.5px;color:var(--yf-sub);font-weight:600}
.yf-chunk pre{margin:0;white-space:pre-wrap;word-break:break-word;font:13px/1.75 -apple-system,"PingFang SC",sans-serif;color:var(--yf-ink)}
.yf-sec{font-size:13px;color:var(--yf-faint);margin:22px 0 12px}
.yf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px}
.yf-card{border:1px solid var(--yf-line);border-radius:16px;padding:18px 20px;background:var(--yf-paper)}
.yf-ct{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:600;margin-bottom:8px}
.yf-ct code{margin-top:2px;font-size:12px;color:var(--yf-faint);font-weight:400;font-family:ui-monospace,Menlo,monospace}
.yf-cd{font-size:14px;line-height:1.7;color:var(--yf-sub)}
.yf-ric{width:32px;height:32px;border-radius:9px;flex:none;display:flex;align-items:center;justify-content:center;background:var(--yf-active);color:var(--yf-ink)}
.yf-pill{display:inline-block;white-space:nowrap;flex:none;font-size:12px;padding:2px 9px;border-radius:999px;background:#E7F8F0;color:#047857;margin-left:auto;font-weight:500}
.yf-pill.w{background:#FFF4E5;color:#B45309}
.yf-li{width:calc(100% - 16px);text-align:left;border:none;font-family:inherit;background:none;color:inherit}
.yf-row{display:block;text-decoration:none;color:inherit;min-width:0}
.yf-row:focus-visible{outline:2px solid var(--yf-blue)}
.yf-row:hover .yf-rt{color:var(--yf-blue)}
.yf-ct code{overflow-wrap:anywhere}
.yf-grid:has(>:nth-child(3)){grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr))}
.yf-grid .yf-card:nth-child(2) .yf-ric{color:#9060d6;background:#f2ebff}
.yf-grid .yf-card:nth-child(3) .yf-ric{color:#158067;background:#e2f7f1}
.yf-head,.yf-tabs,.yf-acts,.yf-r3{flex-wrap:wrap}
.yf-head h1{gap:12px}.yf-head h1 span{font-size:13px;font-weight:450}
.yf-head p{line-height:1.6}
.yf-ric{color:var(--yf-blue)}
.yf-card,.yf-row{box-shadow:var(--yf-shadow)}
.yf-tab{font-size:14px}.yf-tab.on,.yf-li.on{color:var(--yf-blue)}
.yf-li{overflow-wrap:anywhere}
@container yf-page (max-width:720px){
 .yf-kb{height:auto;grid-template-columns:minmax(0,2fr) minmax(0,3fr)}
 .yf-col{max-height:260px}
 .yf-col:last-child{grid-column:1/-1;max-height:none;min-height:200px}
 .yf-li,.yf-ch{font-size:13px;padding:9px;margin:0;width:100%;box-sizing:border-box}
 .yf-tab{padding:0 8px}
}
/* 连接器共用面板路由，展开时入口只保留在左轨。 */
[data-sidebar-scrollport] [class*="_panelEntry"]:has(button[aria-label="连接器"]){display:none}
body:has(.yf-connectors) .yf-rail .yf-plug{background:var(--yf-solid);color:var(--yf-inverse)}
.yf-service-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,282px),1fr));gap:15px}
.yf-connectors section{margin:26px 0}
.yf-connectors h2{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:550;margin:0 0 13px}
.yf-connectors small,.yf-step small,.yf-hint{font-size:12px;font-weight:400;color:var(--yf-sub);line-height:1.6}
.yf-service{display:flex;flex-direction:column;padding:20px;border:1px solid var(--yf-line);border-radius:17px;corner-shape:round;background:var(--yf-paper);box-shadow:var(--yf-shadow)}
.yf-service-top,.yf-health,.yf-service-actions,.yf-link,.yf-open{display:flex;align-items:center;gap:7px}
.yf-service-top strong{font-size:16px;font-weight:600;margin-left:4px}
.yf-service-mark{display:grid;place-items:center;background:var(--yf-active);color:var(--yf-blue);width:38px;height:38px;border-radius:13px;corner-shape:round}
.yf-service[data-health="on"]:nth-child(2) .yf-service-mark{background:#e7f8f1;color:#058f74}
.yf-service p{font-size:13px;color:var(--yf-sub);line-height:1.75;flex:1;margin:16px 0 7px}
.yf-health{margin-left:auto;font-size:12px;flex:none;color:var(--yf-sub)}
.yf-health i{width:7px;height:7px;background:currentColor;border-radius:50%}
[data-health="on"] .yf-health{color:#0a986f}
[data-health="on"] .yf-health i{box-shadow:0 0 0 4px #18b88615}
[data-health="off"]{background:var(--yf-bg);box-shadow:none;color:var(--yf-sub);padding:16px 18px}
[data-health="off"] .yf-service-mark,[data-health="error"] .yf-service-mark{color:var(--yf-faint);background:var(--yf-line)}
[data-health="off"] p{margin:10px 0 0}
[data-health="error"] :is(.yf-hint,.yf-health){color:#c67a1c}
.yf-service-actions{border-top:1px solid var(--yf-line);margin-top:15px;padding-top:13px}
.yf-service-actions .yf-link{margin-left:auto}
.yf-link,.yf-open{border:none;background:transparent;color:var(--yf-blue);font:inherit;font-size:13px;cursor:pointer;padding:4px 0}
.yf-open{color:var(--yf-sub);padding:5px;border-radius:8px}
.yf-open:hover,.yf-form:hover{background:var(--yf-hover)}
.yf-link:hover{text-decoration:underline}
.yf-form{text-align:left;color:var(--yf-ink);font-family:inherit;cursor:pointer}
.yf-form .yf-ct>svg{margin-left:auto;color:var(--yf-faint)}
.yf-review{max-width:860px;margin:32px auto;overflow-wrap:anywhere}
.yf-review h2,.yf-step{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.yf-review h2{font-size:20px;margin:0 0 10px}
.yf-review h3{font-size:15px;margin:28px 0 12px}
.yf-step{font-size:14px;padding:13px 0;border-bottom:1px solid var(--yf-line)}
.yf-step small{margin-left:auto}
.yf-review dl{background:var(--yf-bg);border-radius:15px;padding:15px 19px}
.yf-review dl div{display:grid;grid-template-columns: minmax(92px,25%) 1fr;font-size:14px;line-height:1.7;gap:10px;padding:5px 0}
.yf-review dt{color:var(--yf-sub)}.yf-review dd{margin:0}
.yf-review .yf-acts{margin-top:25px}
.yf-btn:disabled{cursor:wait;opacity:.65}
.yf-lookup{display:flex;align-items:center;gap:8px;padding:7px 11px;border:1px solid var(--yf-line);border-radius:12px;color:var(--yf-sub);background:var(--yf-bg);font-size:13px}
.yf-lookup input{border:none;background:transparent;outline:none;min-width:0;width:160px;font:inherit;color:var(--yf-ink)}
.yf-lookup:focus-within{border-color:var(--yf-blue)}
.yf-kb .yf-col:last-child .yf-ch{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}
.yf-skill-action{margin-top:auto;align-self:flex-start}
.yf-grid .yf-card:has(.yf-skill-action){display:flex;flex-direction:column;gap:6px}
[data-approval-key]:has(.yf-check) [class*="_card"]{border-color:var(--yf-line);border-radius:19px;box-shadow:0 5px 28px #23375912}
[data-approval-key]:has(.yf-check) [class*="_strip"]{background:var(--yf-active);color:var(--yf-blue)}
[data-approval-scroll]:has(.yf-check){max-height:min(48vh,440px);padding:16px 20px}
[data-approval-scroll] .yf-check{font-size:14px;font-weight:400;line-height:1.9;color:var(--yf-ink);white-space:pre-wrap;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
[data-approval-scroll] .yf-check::first-line{font-size:17px;font-weight:650;line-height:2.1}
@container yf-page (max-width:540px){.yf-service{padding:14px}.yf-acts{flex:0 1 auto}.yf-lookup input{width:140px}.yf-step{gap:8px}.yf-page .yf-head{gap:10px}}

[data-disclosure-row][aria-expanded="false"] [data-yf-label]{font-size:0}
[data-disclosure-row][aria-expanded="false"] [data-yf-label]::after{content:attr(data-yf-label);font-size:14px;color:var(--yf-sub)}
[data-disclosure-row][aria-expanded="false"]:has([data-yf-label]) [class*="_title"],
[data-disclosure-row][aria-expanded="false"]:has([data-yf-label]) [data-shimmer] > [aria-hidden="true"],
[data-disclosure-row][aria-expanded="false"]:has([data-yf-label]) [class*="_sep"]{display:none}
[data-slot="conversation.chat.node"]:has([data-context-source]){display:none!important}
[data-testid="schedule-recommendations"]:has(.yf-schedules)>ul{display:none}
.yf-schedules{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:12px}
.yf-schedules button{display:grid;gap:8px;align-content:start;font:inherit;text-align:left;color:var(--yf-ink);cursor:pointer}
.yf-schedules button:hover{background:var(--yf-hover);border-color:var(--yf-blue)}
.yf-schedules strong{font-weight:600;font-size:15px}
.yf-schedules span{font-size:13px;color:var(--yf-sub);line-height:1.65;min-height:3.3em}
.yf-schedules small{color:var(--yf-blue);font-size:12px}
.yf-flow,.yf-auth{box-sizing:border-box;color:var(--yf-ink);font:14px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;letter-spacing:0;overflow-wrap:anywhere}
.yf-flow{width:100%;margin:14px 0 6px;padding:17px 20px 0;background:var(--yf-paper);border:1px solid var(--yf-line);border-radius:18px;box-shadow:0 4px 16px #23345c08;text-align:left}
.yf-flow :is(div,header,summary,span,b,li){box-sizing:border-box}
.yf-flow header,.yf-flow summary,.yf-flow summary span,.yf-flow ol,.yf-flow li,.yf-flow i,.yf-bill>div,.yf-bill button,.yf-flow-mark,.yf-auth header{display:flex;align-items:center;gap:8px}
.yf-flow-mark{background:var(--yf-active);color:var(--yf-blue);height:30px;width:30px;border-radius:9px;justify-content:center}
.yf-flow header strong{font-size:16px;font-weight:600}
.yf-flow-status{margin-left:auto;color:var(--yf-blue);background:var(--yf-active);border-radius:7px;padding:3px 9px;font-size:12px}
.yf-flow-status.done{background:#18a97d12;color:#17916f}
.yf-flow-status.warn,.yf-record [data-phase="fail"]{background:#f59e0b14;color:#bd7016}
.yf-flow ol{gap:10px 0;list-style:none;padding:0;margin:17px 0;flex-wrap:wrap}
.yf-flow li{gap:6px;white-space:nowrap;font-size:13px;color:var(--yf-sub);padding:0;margin:0}
.yf-flow li:not(:last-child)::after{content:"";height:1px;width:clamp(10px,1.2vw,24px);margin:0 8px 0 2px;background:var(--yf-line)}
.yf-flow i{border-radius:50%;width:17px;height:17px;justify-content:center;color:#c26810;font-style:normal;background:#f59e0b18}
.yf-flow i svg{stroke-width:2.7}
.yf-flow li[data-phase=ok] i{background:#17a37917;color:#089975}
.yf-flow li[data-phase=wait] i{background:var(--yf-active);color:var(--yf-blue)}
.yf-flow li[data-phase=wait] i::after{content:"";width:7px;height:7px;border-radius:100%;background:currentColor}
.yf-bill{background:var(--yf-bg);padding:12px 14px;border-radius:11px;margin:0 0 14px}
.yf-bill>div{justify-content:space-between;flex-wrap:wrap}
.yf-bill b,.yf-bill>div:first-child span{font-weight:600}
.yf-bill>div+div{margin-top:5px;color:var(--yf-sub);font-size:13px}
.yf-bill button,.yf-reading-action{cursor:pointer;font:inherit;color:var(--yf-blue);padding:0;border:0;background:none}
.yf-flow summary{color:var(--yf-sub);font-size:12.5px;cursor:pointer;padding:11px 0;list-style:none}
.yf-flow summary span{margin-left:auto;gap:4px}
.yf-flow summary::-webkit-details-marker{display:none}
.yf-flow details{border-top:1px solid var(--yf-line)}
.yf-flow details[open] summary span svg{transform:rotate(90deg)}
.yf-flow summary:hover,.yf-bill button:hover,.yf-reading-action:hover{color:var(--yf-blue);text-decoration:underline}
.yf-record{display:grid;grid-template-columns:68px minmax(0,1fr) auto;gap:8px;border-top:1px dashed var(--yf-line);padding:8px 0;font-size:13px}
.yf-record small{display:block;font-size:12px;color:var(--yf-sub)}
.yf-record small:last-child{align-self:start}
.yf-auth{width:100%;display:block}
.yf-auth header{margin:0 0 12px;font-size:16px;font-weight:600;flex-wrap:wrap}
.yf-auth header b{margin-left:auto;color:var(--yf-blue);font-size:19px;font-variant-numeric:tabular-nums}
.yf-auth dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,218px),1fr));gap:9px 20px;padding:14px;margin:0;background:var(--yf-bg);border-radius:12px}
.yf-auth dl div{display:flex;gap:12px;align-items:baseline}
.yf-auth dl div.wide{grid-column:1/-1}
.yf-auth dt{margin:0;min-width:58px;font-size:13px;color:var(--yf-sub);flex:none}
.yf-auth dd{margin:0;font-size:14px;font-weight:500}
.yf-auth footer{color:var(--yf-sub);font-size:12px;margin:10px 0 0}
.yf-auth-original,[data-composer-stat=activity]{display:none!important}
[data-approval-scroll]:has(.yf-auth) [class*="_heading"]{display:block}
[data-approval-key]:has(.yf-auth) [class*="_actionRow"] button,[data-question-key] footer button{border-radius:10px}
[data-question-key] section{border:1px solid var(--yf-line);box-shadow:0 6px 28px #23375912;border-radius:18px;background:var(--yf-paper);overflow:hidden}
[data-question-key] header{background:var(--yf-active);color:var(--yf-blue)}
[data-question-key] [class*="_eyebrow"]{color:var(--yf-blue);font-size:13px}
[data-question-key] [class*="_eyebrow"]::before{content:"待补充  /  ";font-weight:400}
[data-question-scroll] h2{font-size:16px;font-weight:600;line-height:1.6}
[data-question-scroll] [data-option-row]{border-radius:11px}
[data-question-scroll] [data-option-row]:has([aria-checked=true]){background:var(--yf-active)}
.yf-reading-action{display:block;font-size:13px;margin:12px 0}
.yf-preview [class*="_markdown"]{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
.yf-preview:focus-within [class*="_markdown"]:focus-within{display:block}
.yf-explain{margin:6px 0 2px}
.yf-fold-report>.yf-later{display:none!important}
@media(max-width:650px){.yf-flow{padding:14px 12px 0}.yf-flow li{font-size:12px}.yf-flow ol{gap:8px 6px}.yf-flow li:not(:last-child)::after{display:none}.yf-flow summary{font-size:12px}.yf-auth dl{padding:10px}.yf-bill>div+div{font-size:12px}}
[data-conversation-content]:has([data-question-key] [data-question-scroll],[data-approval-key]) [data-chat-running]{display:none}
[data-question-scroll]{padding-top:14px}
[data-question-scroll] [data-option-row]{margin:4px 0;border:1px solid var(--yf-line)}
[data-question-scroll] [data-option-row]:has([aria-checked=true]){border-color:var(--yf-blue)}
[data-question-scroll] [data-option-row] button[role]{padding:10px 12px}
[data-question-scroll] [data-option-row] [class*="_optionLabel"]{font-weight:500}
[data-question-scroll] [data-option-row] [data-option-description]{color:var(--yf-sub);font-size:13px}
[data-chat-running] [class*="_runningIcon"]{display:none}
[data-chat-running] [class*="_runningContent"]{display:none}
[data-chat-running]::after{content:"Biu-Work正在处理…";font-size:13px;color:var(--yf-blue)}
[data-approval-key]:has(.yf-auth) [class*="_strip"]{font-size:0}
[data-approval-key]:has(.yf-auth) [class*="_strip"]::after{content:"请核对本次操作";font-size:13px}
.yf-flow{margin:8px 0 4px;padding:14px 17px 0}
.yf-flow ol{margin:12px 0}
.yf-bill{padding:10px 13px;margin-bottom:12px}
.yf-flow summary{padding:10px 0}
.yf-record code{font:11px/1.5 ui-monospace,monospace;color:var(--yf-faint);background:none}
[data-composer-stat=usage],.yf-muted-row{display:none!important}
[data-chat-flow-kind="assistant-step"] blockquote:has(.yf-quote-copy){
  margin:10px 0;padding:12px 15px;border-radius:12px;border:1px solid var(--yf-line);background:var(--yf-bg);color:var(--yf-ink);font-size:14px;line-height:1.7
}
.yf-quote-copy{background:transparent;color:var(--yf-blue);font:inherit;font-size:13px;border:none;padding:0;cursor:pointer}
.yf-quote-copy:hover{text-decoration:underline}
.yf-fold-report blockquote:has(.yf-quote-copy)::before{content:attr(data-yf-quote);display:block;color:var(--yf-sub);font-size:12px;font-weight:500;margin:0 0 6px}
.yf-fold-report blockquote:has(.yf-quote-copy) p{margin:0 0 6px}
.yf-fold-report>.yf-reading-action{margin:7px 0 0}
.yf-bill>div:last-child{font-size:12px}
.yf-bill>div:last-child button{font-size:12px;gap:4px}
.yf-flow .yf-bill>div+div{margin-top:4px}
.yf-flow summary{cursor:pointer}
.yf-flow summary:focus-visible,.yf-flow button:focus-visible,.yf-quote-copy:focus-visible,.yf-reading-action:focus-visible{outline:2px solid var(--yf-blue);outline-offset:2px}
.yf-connector-help{margin-top:18px;color:var(--yf-sub);font-size:13px;line-height:1.8;overflow-wrap:anywhere}
.yf-connector-help summary{cursor:pointer;color:var(--yf-blue)}
.yf-connector-help p{margin:8px 0}

`;
    function ensureStyles() {
      if (document.getElementById("biu-work-brand-style")) return;
      const s = document.createElement("style"); s.id = "biu-work-brand-style"; s.textContent = CSS; document.head.appendChild(s);
    }
    const api = (p) => fetch("/api/yunfan" + p, { credentials: "same-origin" }).then((r) => r.json()).catch(() => ({ ok: false }));
    const open = (url) => { if (/^https?:\/\//i.test(url)) window.open(url, "_blank", "noopener"); };
    let CFG = {oaWeb:"",kbWeb:""};
    api("/config").then(c => { if (c.ok) CFG = c; });

    function SidebarMark() { return Logo(31); }
    function SidebarName() { return el("span", { className: "yf-brand" }, "工作台"); }
    function HeroMark() { return el(Home); }
    function goNav(label) {
      const button = [...document.querySelectorAll('[data-slot="sidebar"] button[class*="_panelRow"]')]
        .find(b => b.getAttribute("aria-label") === label);
      button?.click();
    }
    const newTask = () => document.querySelector('[data-slot="sidebar.session.action"] button[class*="_newSession"]')?.click();
    function Header() {
      return el("div", { className: "yf-bar" },
        el("strong", null, "Biu-Work"), el("span", null, "3.0"),
        el("div", { className: "yf-actions" },
          el("button", { type: "button", onClick: () => goNav("我的单据") }, icon(I.doc, 15), "我的单据"),
          el("button", { type: "button", onClick: newTask }, icon(I.plus, 16), "新建任务")));
    }

    // 快捷入口仅填入草稿，发送和后续确认都交给宿主处理。
    let workspace;
    function compose(prompt) {
      workspace.startSession(undefined, { prompt, whenDraftExists: "append" });
    }

    const SUGGESTIONS = [
      "去上海出差，住宿费每天最多能报销多少？",
      "帮我汇总本季度的差旅费用，按部门列出支出明细。",
      "客户合同需要盖章，应该提前准备哪些材料？",
      "上周的报销申请到哪一步了？现在由谁审批？",
    ];
    function Waves() {
      return el("svg", { className: "yf-waves", viewBox: "0 0 240 90", preserveAspectRatio: "none", "aria-hidden": true },
        Array.from({ length: 30 }, (_, i) => el("path", {
          key: i, fill: "none", stroke: i < 14 ? "#85B9FF" : "#9B9CFF", strokeWidth: .86, opacity: .68 - i * .016,
          d: `M-10 ${65+i*1.3} C65 ${10+i*3.8} 100 ${145-i*3.5} 180 ${48+i*1.25} Q220 ${-2+i*1.3} 255 ${19+i*2.6}`
        })));
    }
    class Home extends React.Component {
      state = { pending: null, question: 0, failed: false };
      componentDidMount() {
        this.load();
        window.addEventListener("focus", this.load);
      }
      componentWillUnmount() { window.removeEventListener("focus", this.load); }
      load = async () => {
        const result = await api("/applications");
        this.setState({ failed: !result.ok, pending: (result.items || []).filter(a => a.status === "审批中") });
      };
      render() {
        const { pending, question, failed } = this.state;
        const approver = pending?.[0]?.current_approver?.split("（")[0];
        const caption = failed ? "点击重新连接 OA" : !pending ? "正在读取单据…" :
          !pending.length ? "暂无审批中的单据" : approver ? "最近一笔由" + approver + "审批" : pending[0].title;
        const task = ([label, ic, text], pill) => el("button", { type: "button", key: ic, onClick: () => compose(text), "aria-label": label, title: text },
          el("span", { className: "yf-symbol yf-" + ic }, icon(I[ic], 16)), label, pill ? null : icon(I.right, 14));
        return el("span", { className: "yf-home" },
          el("span", { className: "yf-welcome" }, Logo(56),
            el("strong", { role: "heading", "aria-level": 1 }, "你好，今天想办点什么？"),
            el("span", null, "查制度、办审批、做报表，都可以交给Biu-Work。")),
          el("span", { className: "yf-cards" },
            el("button", { className: "yf-progress", type: "button", onClick: failed ? this.load : () => goNav("我的单据") },
              el(Waves),
              el("span", { className: "yf-cap" }, icon(I.clock, 16), "审批进度", icon(I.arrow, 16)),
              el("span", { className: "yf-number" }, el("b", null, failed || !pending ? "–" : pending.length), "张单据审批中"),
              el("span", { className: "yf-detail", title: caption }, caption)),
            el("span", { className: "yf-forms" },
              el("span", { className: "yf-cap" }, "常用申请"),
              [2, 3, 6].map(i => task(CHIPS[i], false))),
            el("span", { className: "yf-ask" },
              el("span", { className: "yf-cap" }, icon(I.spark, 17), "试试这样问",
                el("button", { type: "button", title: "换个问题", "aria-label": "换个问题", onClick: () => this.setState({ question: (question + 1) % SUGGESTIONS.length }) }, icon(I.refresh, 15))),
              el("button", { className: "yf-suggestion", type: "button", onClick: () => compose(SUGGESTIONS[question]) },
                el("span", { "aria-live": "polite" }, SUGGESTIONS[question]), el("span", null, "填入对话", icon(I.arrow, 14))))),
          el("span", { className: "yf-shortcuts" }, [0, 1, 4, 5].map(i => task(CHIPS[i], true))));
      }
    }

    class Identity extends React.Component {
      state = { me: null, error: false };
      componentDidMount() {
        api("/me").then(r => this.setState({ me: r.ok ? r.me : null, error: !r.ok }));
      }
      render() {
        const { me, error } = this.state;
        const name = me?.姓名 || "Biu-Work员工";
        const line = error ? "OA 未连接" : me ? [me.部门, me.职级].filter(Boolean).join(" · ") : "正在连接 OA…";
        const action = (ic, label, onClick) => el("button", { key: ic, type: "button", className: "yf-tool yf-" + ic, title: label, "aria-label": label, onClick }, icon(I[ic], 19));
        return el(React.Fragment, null,
          el("nav", { className: "yf-rail", "aria-label": "快捷导航" },
            Logo(38),
            action("chat", "新建对话", newTask),
            action("search", "搜索最近任务", () => requestAnimationFrame(() => document.querySelector('[data-sidebar-workspace-header] [class*="_searchButton"]')?.click())),
            el("span", { className: "yf-rule" }),
            action("plug", "连接器", () => goNav("连接器"))),
          el("button", { type: "button", className: "yf-id", title: "打开 OA 工作台", onClick: () => open(CFG.oaWeb + "/workbench") },
            el("span", { className: "yf-av" }, name.slice(-1), me && el("i")),
            el("span", { className: "yf-idt" }, el("b", null, name), el("span", null, line)), icon(I.ext, 14)));
      }
    }
    function IdentitySlot() { return el(Identity); }


    const SYSTEMS = [
      ["oa","Biu-Work OA","grid","查询员工身份、假期余额、单据和费用统计，办理六类申请。","读写 · 逐笔确认","我的单据"],
      ["kb","公司知识库","shelf","检索制度、通知和办事指南，阅读原文并引用依据。","只读 · WeKnora","资料库"],
      ["mail","企业邮箱","mail","收发邮件、整理往来记录。"],
      ["calendar","企业日历","cal","查询空闲时间、安排日程。"],
      ["drive","企业云盘","folder","检索和保存团队文件。"],
      ["crm","客户管理","people","查询客户资料和商机进展。"],
      ["meeting","会议室预订","meeting","查询空闲会议室、创建预订。"],
      ["it","IT 服务台","tools","提交报修工单、跟踪处理进度。"],
      ["purchase","采购系统","bag","查询采购目录、发起采购申请。"]
    ];
    const STATES = {on:"已连接", off:"未连接", error:"连接异常", loading:"检测中"};
    class Connectors extends React.Component {
      state = { services: null, filter:"全部", updated:null };
      componentDidMount() { this.load(); }
      load = async () => {
        this.setState({services:null});
        const r = await api("/connectors");
        const services = r.ok ? r.connectors : ["oa","kb"].map(id => ({ id, state:"error", hint:"无法读取服务状态" }));
        this.setState({services, updated:new Date().toLocaleTimeString("zh-CN",{hour12:false})});
      };
      render() {
        const {services, filter, updated} = this.state;
        const list = SYSTEMS.map(([id,name,ic,desc,access,target]) => ({
          id,name,ic,desc,access,target,state:target ? "loading" : "off",
          ...services?.find(x => x.id === id)
        }));
        const ready = list.filter(x => x.state === "on").length;
        const renderCard = item => {
          const {state,id,name,ic,desc,access,target,hint} = item;
          return el("article",{key:id,className:"yf-service", "data-health":state},
            el("div",{className:"yf-service-top"},
              el("span",{className:"yf-service-mark"},icon(I[ic],21)),
              el("strong",null,name),el("span",{className:"yf-health"},el("i"),STATES[state])),
            el("p",null,desc),
            target && el("div",{className:"yf-hint"},hint || "正在验证访问权限…"),
            state === "on" && el("div",{className:"yf-service-actions"},
              el("small",null,access),
              el("button",{className:"yf-link",onClick:()=>goNav(target)},target,icon(I.right,14)),
              el("button",{className:"yf-open",title:"打开"+name,"aria-label":"打开"+name,onClick:()=>open(id==="oa" ? CFG.oaWeb+"/workbench" : CFG.kbWeb)},icon(I.ext,15)))
          );
        };
        return el("div",{className:"yf-page yf-connectors"},
          el("div",{className:"yf-head"},
            el("div",null,el("h1",null,"连接器",el("span",null,services ? ready+" / "+list.length+" 已连接" : "正在检测")),
              el("p",null,"Biu-Work只能调用已连接的公司系统。",services && "上次检测 "+updated)),
            el("button",{className:"yf-btn",disabled:!services,onClick:this.load},icon(I.refresh,15),services?"重新检测":"检测中…")),
          el("div",{className:"yf-tabs"},["全部","已连接","未连接","连接异常"].map(t =>
            el("button",{key:t,className:"yf-tab"+(t===filter?" on":""),"aria-pressed":filter===t,onClick:()=>this.setState({filter:t})}, t))),
          (filter==="全部"||filter==="已连接")&&el("section",null,
            el("h2",null,"工作台内置"),
            el("article",{className:"yf-noon",style:{background:"linear-gradient(110deg,#123e3e,#286659)",color:"#fff",borderRadius:18,padding:"20px 24px",display:"flex",alignItems:"center",flexDirection:"row",flexWrap:"wrap",gap:16}},
              el("div",{style:{flex:"1 1 230px"}},el("strong",{style:{fontSize:20,color:"#fff"}},"午休时光"),
              el("div",{style:{color:"#d9ece5",fontSize:14,marginTop:6}},"午间音乐 · 柔和铃声 · 掼蛋与角色扮演桌游")),
              el("button",{id:"biu-work-break-open",className:"yf-btn",style:{background:"#f9f4e4",color:"#19483c"},onClick:()=>showRest()},"进入午休时光",icon(I.right,14)))),
          [["on","已连接"],["loading","正在检测"],["error","需要处理"],["off","未连接"]].map(([state,title])=>{
            const group = list.filter(x=>x.state===state && (filter==="全部" || STATES[state]===filter));
            if (!group.length) return null;
            return el("section",{key:state},el("h2",null,title,el("small",null,group.length)),
              el("div",{className:"yf-service-grid"},group.map(renderCard)));
          }),
          filter!=="全部" && !list.some(x=>STATES[x.state]===filter) && el("div",{className:"yf-empty"}, services?"暂无"+filter+"的系统":"正在检测…"),
          (filter==="全部" || filter==="未连接") && el("p",{className:"yf-hint"},"灰色系统尚未接入。订票、订酒店和代发消息暂不可用。"),
          el("details",{className:"yf-connector-help"},
            el("summary",null,"如何配置和核对工具调用？"),
            el("p",null,"在Biu-Work 的 biu-work.env 中填写课堂配置，保存后完全退出并重新启动。不要把密钥发到对话里。"),
            el("p",null,"Biu-Work OA  ·  YUNFAN_OA_URL 填以 /mcp 结尾的地址，YUNFAN_OA_KEY 使用本人账号的密钥。提供 6 项查询和 2 项写入。"),
            el("p",null,"公司知识库  ·  YUNFAN_KB_URL 填 WeKnora 服务地址，YUNFAN_KB_KEY 使用课堂只读密钥。模型单独使用 AIHUBMIX_API_KEY。"),
            el("p",null,"点亮表示接口可访问且工具已加载。每轮对话的「调用记录」会显示用过的工具、返回结果和未执行的请求。")));
      }
    }

    const FIELD = {
      destination:"目的地",start_date:"开始日期",end_date:"结束日期",purpose:"出差事由",visit_target:"拜访对象",transport_mode:"交通方式",
      transport_budget:"往返交通费（元）",lodging_per_night:"住宿单价（元）",nights:"晚数",local_transport_budget:"市内交通费（元）",over_standard_reason:"超标说明",
      trip_no:"关联出差单",description:"报销说明",over_standard_approval_no:"超标审批单",leave_type:"假别",days:"天数",reason:"事由",medical_cert:"医院证明",
      doc_name:"文件名称",doc_type:"文件类型",counterparty:"对方单位",contract_amount:"合同金额（元）",seal_type:"印章类型",legal_review_no:"法务审核号",copies:"份数",
      customer_name:"客户名称",product:"产品",list_price:"原价（元）",discount:"折扣（折）",campaign_name:"活动",face_value:"面额（元）",quantity:"数量",threshold:"门槛（元）",valid_days:"有效天数",channel:"渠道"
    };
    class Detail extends React.Component {
      state = {info:null,error:false};
      componentDidMount(){this.load();}
      load = async () => {
        this.setState({error:false});
        const r = await api("/application?no="+encodeURIComponent(this.props.item.application_no));
        this.setState({info:r.application,error:!r.ok});
      };
      render(){
        const {item,close}=this.props, {info:a,error}=this.state;
        return el("div",{className:"yf-page"},
          el("div",{className:"yf-head"},
            el("button",{className:"yf-btn",onClick:close},"‹　我的单据"),
            el("button",{className:"yf-btn",onClick:()=>open(CFG.oaWeb+"/app/"+item.application_no)},"在 OA 中打开",icon(I.ext,15))),
          error ? el("button",{className:"yf-btn",onClick:this.load},"读取失败，点击重试") : !a ? el("div",{className:"yf-empty"},"正在核对单据…") :
          el("div",{className:"yf-review"},
            el("h2",null,a.title, el("span",{className:"yf-st "+(STATUS[a.status]||"s4")},a.status)),
            el("p",{className:"yf-hint"},[a.application_no,a.submitted_at,a.amount!=null && (a.form_code==="LEAVE" ? a.amount+" 天" : "¥ "+Number(a.amount).toLocaleString("zh-CN"))].filter(Boolean).join("　·　")),
            el("h3",null,"审批进度"),
            (a.approval_flow||[]).map((step,i)=>el("div",{className:"yf-step",key:i},
              el("span",{className:"yf-st "+(STATUS[step.状态]||"s4")},step.状态),
              el("b",null,step.审批人),step.节点, el("small",null,step.时间), step.意见 && el("span",null,step.意见))),
            (a.reject_reason||a.withdraw_reason) && el("p",null,a.reject_reason||a.withdraw_reason),
            el("h3",null,"申请明细"),
            el("dl",null,Object.entries(a.data||{}).filter(([k,v])=>k!=="items" && v!=null && v!=="").map(([k,v])=>
              el("div",{key:k},el("dt",null,FIELD[k]||k),el("dd",null,typeof v==="object"?JSON.stringify(v):String(v))))),
            (a.data?.items||[]).map((x,i)=>el("div",{className:"yf-step",key:i},x.date,x.type,el("b",null,"¥ "+x.amount),
              x.nights ? x.nights+" 晚" : null, x.invoice_title, "票号 "+x.invoice_no,x.note)),
            el("div",{className:"yf-acts"},
              a.status==="审批中" && el("button",{className:"yf-btn",onClick:()=>compose("我想撤回 "+a.application_no+"。请先查当前状态，说明撤回影响，等我确认。")},"请Biu-Work协助撤回"),
              a.status==="已通过" && item.form_code==="TRIP" && item.reimbursed===false && el("button",{className:"yf-btn pri",onClick:()=>compose("帮我核对出差单 "+a.application_no+" 并准备差旅报销，先确认是否已报销及有无超期。")},"准备报销"),
              el("button",{className:"yf-btn",onClick:()=>compose("帮我查一下单据 "+a.application_no+" 的最新状态和下一步要做的事。")},"询问进度"))));
      }
    }
    class FormList extends React.Component {
      state={forms:null};
      componentDidMount(){this.load();}
      load=async()=>{
        this.setState({forms:null});
        const r=await api("/forms");
        this.setState({forms:r.ok?r.forms:[],error:!r.ok});
      };
      render(){
        return el("div",{className:"yf-page"},
          el("div",{className:"yf-head"},el("button",{className:"yf-btn",onClick:this.props.close},"‹　我的单据"),
            el("button",{className:"yf-btn",onClick:()=>open(CFG.oaWeb+"/apply")},"在 OA 中填单",icon(I.ext,15))),
          el("div",{className:"yf-head"},el("div",null,el("h1",null,"发起申请"),el("p",null,"选择表单后，Biu-Work会在对话里帮你准备申请。提交前需要你核对并确认。"))),
          this.state.error ? el("button",{className:"yf-btn",onClick:this.load},"读取失败，点击重试") :
          !this.state.forms ? "正在读取 OA 表单…" :
          el("div",{className:"yf-grid"},this.state.forms.map(form=>el("button",{key:form.form_code,className:"yf-card yf-form",onClick:()=>compose("我要办理"+form.name+"（"+form.form_code+"），请先查本人信息和 OA 表单，核对制度并一次列出还需要我提供的资料。")},
            el("div",{className:"yf-ct"},el("span",{className:"yf-ric"},icon(I[({TRIP:"plane",TRAVEL_EXPENSE:"receipt",SEAL:"seal",LEAVE:"cal",COUPON:"ticket",DISCOUNT:"tag"})[form.form_code]||"doc"],17)),form.name,icon(I.arrow,16)),
            el("div",{className:"yf-cd"},form.desc)))));
      }
    }


    // ============ 我的单据 ============
    const STATUS = { "审批中": "s1", "已通过": "s2", "已驳回": "s3", "已撤回": "s4" };
    class AppsPage extends React.Component {
      constructor(p) { super(p); this.state = { items: null, tab: "全部" }; this.load = this.load.bind(this); }
      componentDidMount() { this.load(); }
      load() { this.setState({ items: null }); api("/applications").then((r) => this.setState({ items: r.items || [], error: !r.ok })); }
      render() {
        ensureStyles();
        if (this.state.detail) return el(Detail,{item:this.state.detail,close:()=>this.setState({detail:null})});
        if (this.state.forms) return el(FormList,{close:()=>this.setState({forms:false})});
        const items = this.state.items;
        const tabs = ["全部", "审批中", "已通过", "已驳回", "已撤回"];
        const count = (t) => (items || []).filter((a) => t === "全部" || a.status === t).length;
        const shown = (items || []).filter((a) => this.state.tab === "全部" || a.status === this.state.tab);
        return el("div", { className: "yf-page" },
          el("div", { className: "yf-head" },
            el("div", null, el("h1", null, "我的单据", el("span", null, "审批中心"))),
            el("div", { className: "yf-acts" },
              el("button", { className: "yf-btn", disabled: items === null, onClick: this.load }, icon(I.refresh, 15), "刷新"),
              el("button", { className: "yf-btn pri", onClick: () => this.setState({forms:true}) }, icon(I.plus, 16), "发起申请"))),
          el("div", { className: "yf-tabs" }, tabs.map((t) => el("button", { key: t, className: "yf-tab" + (this.state.tab === t ? " on" : ""), onClick: () => this.setState({ tab: t }) }, t, el("i", null, items ? `(${count(t)})` : "")))),
          items === null ? el("div", { className: "yf-empty" }, "正在从 OA 读取…") :
          this.state.error ? el("div", { className: "yf-empty" }, "暂时无法连接 OA，请点击刷新重试。") :
          shown.length === 0 ? el("div", { className: "yf-empty" }, this.state.tab === "全部" ? "暂无单据" : "暂无" + this.state.tab + "的单据") :
          el("div", { className: "yf-list" }, shown.map((a) => el("button", { type:"button", key:a.application_no, className:"yf-row yf-form", onClick:()=>this.setState({detail:a}) },
            el("div", { className: "yf-r1" }, el("span", { className: "yf-rt", title: a.title }, a.title), el("span", { className: "yf-st " + (STATUS[a.status] || "s4") }, a.status)),
            el("div", { className: "yf-rd" }, a.form + (a.status === "审批中" && a.current_approver ? "　·　当前在 " + a.current_approver : a.dates ? "　·　" + a.dates : "")),
            el("div", { className: "yf-r3" }, el("span", null, a.application_no + "　" + (a.submitted_at || "").slice(0, 16)),
              el("b", null, a.form_code === "LEAVE" ? (a.amount ? a.amount + " 天" : "") : a.amount ? "¥ " + Number(a.amount).toLocaleString("zh-CN") : ""))))));
      }
    }

    // ============ 知识库 ============
    // 只排版知识库的纯文本、表格和文号，不解释 HTML 和外部资源。
    function reading(content) {
      const rows = content.split(/\r?\n/).map(t=>t.trim());
      const blocks = [];
      const inline = t => t.split(/\*\*(.+?)\*\*/g).map((v,i)=>i%2 ? el("strong",{key:i},v) : v);
      for (let i=0; i<rows.length; i++) {
        const line = rows[i];
        if (!line || line==="---") continue;
        if (line.startsWith("|")) {
          const table = [];
          while (rows[i]?.startsWith("|")) {
            const row = rows[i++].replace(/^\||\|$/g,"").split("|").map(t=>t.trim());
            if (!row.every(cell=>/^:?-+:?$/.test(cell))) table.push(row);
          }
          i--;
          blocks.push(el("div",{key:i,className:"yf-table"},el("table",null,el("tbody",null,table.map((r,j)=>el("tr",{key:j},r.map((v,k)=>el(j?"td":"th",{key:k},inline(v)))))))));
        } else if (line.startsWith(">")) {
          blocks.push(el("div",{key:i,className:"yf-meta"},inline(line.slice(1).trim())));
        } else if (/^#+ /.test(line)) {
          blocks.push(el("strong",{key:i,className:"yf-doc-title"},inline(line.replace(/^#+ /,""))));
        } else blocks.push(el("p",{key:i},inline(line)));
      }
      return el("div",{className:"yf-reading"},blocks);
    }
    class KbPage extends React.Component {
      constructor(p) { super(p); this.state = { libs: null, lib: 0, doc: null, chunks: null }; }
      componentDidMount() { this.load(); }
      load = async () => {
        this.setState({ error: false, libs: null });
        const r = await api("/kb");
        this.setState({ libs: r.libraries || [], error: !r.ok });
      };
      async pick(doc) {
        this.setState({ doc, chunks: null, failed: false, raw:false });
        const result = await api("/kb/chunks?id=" + encodeURIComponent(doc.id));
        this.setState(state => state.doc === doc ? { chunks: result.chunks || [], failed: !result.ok } : null);
      }
      render() {
        ensureStyles();
        const libs = this.state.libs || [];
        const query = (this.state.q || "").trim().toLowerCase();
        const matches = libs.flatMap(l=>l.docs.filter(d=>d.title.toLowerCase().includes(query)));
        const lib = libs[this.state.lib];
        const total = libs.reduce((n, l) => n + l.docs.length, 0);
        return el("div", { className: "yf-page" },
          el("div", { className: "yf-head" },
            el("div", null, el("h1", null, "资料库", el("span", null, "公司制度")),
              el("p", null, this.state.error ? "无法连接知识库" : this.state.libs ? `${libs.length} 个知识库 · ${total} 篇文档，制度以现行文件为准。` : "正在读取知识库…")),
            el("div", { className: "yf-acts" },
              el("label",{className:"yf-lookup"},icon(I.search,16),el("input",{type:"search",placeholder:"搜索全部文档标题",value:this.state.q||"",onChange:e=>this.setState({q:e.target.value,doc:null,chunks:null})})),
              el("button", { className: "yf-btn pri", onClick: () => open(CFG.kbWeb) }, "打开知识库",icon(I.ext,14)))),
          this.state.error ? el("button", { className: "yf-btn", onClick: this.load }, "重新加载") :
          el("div", { className: "yf-kb" },
            el("div", { className: "yf-col" }, el("div", { className: "yf-ch" }, "知识库"),
              libs.map((l, i) => el("button", { type: "button", key: l.id, className: "yf-li" + (!query && i === this.state.lib ? " on" : "") + (l.name.includes("废止") ? " arch" : ""), onClick: () => this.setState({ lib: i, q:"", doc: null, chunks: null }) }, l.name, el("em", null, l.docs.length)))),
            el("div", { className: "yf-col" }, el("div", { className: "yf-ch" }, query ? "匹配文档（"+matches.length+"）" : lib ? lib.description || lib.name : "文档"),
              query && !matches.length && el("div",{className:"yf-empty"},"未找到相关文档，试试更短的关键词。"),
              (query ? matches : lib ? lib.docs : []).map((d) => el("button", { type: "button", key: d.id, className: "yf-li" + (this.state.doc && this.state.doc.id === d.id ? " on" : ""), onClick: () => this.pick(d) }, d.title))),
            el("div", { className: "yf-col", key: this.state.doc?.id },
              el("div", { className: "yf-ch" }, this.state.doc ? (this.state.raw ? "原始切片" : "制度正文") : "选择文档，查看制度正文",
                this.state.chunks?.length > 0 && el("button",{className:"yf-link",onClick:()=>this.setState({raw:!this.state.raw})},this.state.raw?"阅读正文":"查看切片"),
                this.state.doc && el("button",{className:"yf-link",onClick:()=>compose("请从公司知识库检索《"+this.state.doc.title+"》，核实是否现行，概括适用范围和关键条款并标注出处。")},"询问Biu-Work",icon(I.arrow,14))),
              this.state.doc && this.state.chunks === null ? el("div", { className: "yf-empty" }, "读取中…") : null,
              this.state.doc && this.state.failed ? el("button", { className: "yf-btn", onClick: () => this.pick(this.state.doc) }, "读取失败，点击重试") : null,
              this.state.doc && !this.state.failed && this.state.chunks?.length===0 && el("div",{className:"yf-empty"},"暂无可读内容，请检查文档解析状态。"),
              (this.state.chunks || []).map((c) => el("div", { key: c.index, className: "yf-chunk" },
                this.state.raw && el("h4", null, `第 ${Number(c.index) + 1} 片 · 第 ${c.start}–${c.end} 字`), this.state.raw ? el("pre", null, c.content) : reading(c.content))))));
      }
    }

    // ============ 技能 ============
    class SkillsPage extends React.Component {
      constructor(p) { super(p); this.state = { skills: null }; }
      componentDidMount() { api("/skills").then((r) => this.setState({ skills: r.skills || [], error: !r.ok })); }
      render() {
        ensureStyles();
        const examples = {
          "biu-work-travel":"请帮我准备一次出差申请，先问我目的地、日期和出行安排。",
          "biu-work-forms":"请列出我可以办理的 OA 申请和每种申请需要的材料。",
          "biu-work-analysis":"请查三季度部门差旅费用，按超支额排序，并核对公司总预算与实际支出。",
          "biu-work-policy":"请查一线城市的住宿标准，并对比员工手册和最新通知。",
          "biu-work-redlines":"报销发票抬头有误可以提交吗？请给出依据和处理办法。",
          "biu-work-templates":"根据 OA 三季度差旅费用给财务总监做一页 PPT，突出超支前三的部门。"
        };
        const NAMES = { "biu-work-forms":"OA 申请与跟进","biu-work-analysis":"费用分析","biu-work-policy":"制度问答", "biu-work-travel": "差旅办事流程", "biu-work-templates": "公司文件模板", "biu-work-redlines": "红线与合规" };
        const card = (ic, title, code, desc, pill, warn) => el("div", { className: "yf-card", key: title },
          el("div", { className: "yf-ct" }, el("span", { className: "yf-ric", style: { width: 30, height: 30, borderRadius: 8 } }, icon(I[ic], 16)),
            el("span", { style: { display: "flex", flexDirection: "column", minWidth: 0 } }, NAMES[(code || "").slice(1)] || title, code ? el("code", null, code) : null),
            pill ? el("span", { className: "yf-pill" + (warn ? " w" : "") }, pill) : null),
          el("div", { className: "yf-cd" }, desc),
          (code ? examples[code.slice(1)] : true) && el("button",{className:"yf-link yf-skill-action",onClick:()=>compose(code ? examples[code.slice(1)] : ic==="cal" ? "帮我创建一个每周一上午九点汇总上周本人报销进度的定时任务，只读查询，仅向我汇报。" : "请按公司模板制作一份出差预算表，先问我行程和预算依据。")},"填入示例",icon(I.arrow,14)));
        return el("div", { className: "yf-page" },
          el("div", { className: "yf-head" }, el("div", null, el("h1", null, "技能"), el("p", null, "Biu-Work会根据任务自动选择技能。你也可以输入 / 手动调用。"))),
          el("div", { className: "yf-sec" }, "公司技能"),
          this.state.error ? "无法读取技能，请重新打开此页。" : !this.state.skills ? "正在读取技能…" : !this.state.skills.length ? "未安装公司技能" :
          el("div", { className: "yf-grid" }, (this.state.skills || []).map((s) => card("spark", s.title, "/" + s.id, s.description, "已安装"))),
          el("div", { className: "yf-sec" }, "通用能力"),
          el("div", { className: "yf-grid" },
            card("doc", "办公文档", null, "生成 Word、Excel、PPT，按公司模板排版，存到“Biu-Work产出”文件夹。"),
            card("cal", "定时任务", null, "让Biu-Work 定时帮你做事，比如每周一整理上周报销进度。")));
      }
    }

    const navIcon = (ic) => function Row() { return el("span", { style: { display: "inline-flex", width: 18, height: 18, alignItems: "center", justifyContent: "center" } }, icon(I[ic], 18)); };
    const page = (C) => function Page() { return el(C); };

    // ============ 文字与杂项 ============
    // 宿主继续管理定时任务，只在空列表替换开发者推荐。
    const reminders = [
      ["审批进度简报","每周一至周五 09:00","查询我审批中的申请，列出单号、当前审批人和需要跟进的事项。"],
      ["报销到期提醒","每周一 09:30","查本人已结束且尚未报销的出差，按现行制度核算期限，标出七天内到期或已逾期的单据。"],
      ["出差前检查","每周五 16:00","根据 OA 里下周的出差申请，列出目的地、审批状态和出行前需要确认的事项。"],
      ["本周申请回顾","每周五 17:00","按状态汇总我本周提交的申请，列出驳回原因和下一步建议。"]
    ];
    function officeSuggestions(root) {
      const host = root.querySelector('[data-testid="schedule-recommendations"]');
      if (!host || host.querySelector(".yf-schedules")) return;
      const grid = document.createElement("div");
      grid.className = "yf-schedules";
      for (const [title,time,description] of reminders) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "yf-card";
        for (const [tag,value] of [["strong",title],["span",description],["small",time]]) {
          const child = document.createElement(tag);
          child.textContent = value;
          button.append(child);
        }
        button.onclick = () => compose("请创建定时任务「"+title+"」，按上海时间"+time+"执行。"+description+"只读查询，仅在这里汇报，不提交、撤回或对外发送。");
        grid.append(button);
      }
      host.append(grid);
    }
    // 只给折叠行做中文摘要。展开内容保留宿主的原始工具名和参数。
    const toolNames = { yunfan_relax:"推荐午休",
      yunfan_check: "核算日期与费用", weknora_search:"检索公司制度", weknora_list_knowledge_bases:"查看可用知识库",
      weknora_read_document:"阅读制度原文", mcp__yunfan_oa__whoami:"核对员工信息", mcp__yunfan_oa__list_forms:"查看申请类型",
      mcp__yunfan_oa__get_form_schema:"核对表单要求", mcp__yunfan_oa__list_my_applications:"查询我的单据",
      mcp__yunfan_oa__get_application:"查看申请详情", mcp__yunfan_oa__query_expense_stats:"查询部门差旅费用",
      mcp__yunfan_oa__submit_application:"提交申请", mcp__yunfan_oa__withdraw_application:"撤回申请"
    };
    // 业务卡订阅当前会话的工具事件。只展示本轮已有记录，不从模型的自然语言推断办理结果。
    const portal = require("react-dom").createPortal;
    const stages = { yunfan_relax:"午休方案",
      whoami:"核对身份", list_forms:"查看表单", get_form_schema:"核对要求", list_my_applications:"查我的单据",
      get_application:"查单据", query_expense_stats:"查费用", submit_application:"提交申请", withdraw_application:"撤回申请",
      weknora_search:"查制度", weknora_read_document:"读原文", weknora_list_knowledge_bases:"查资料库",
      yunfan_check:"核算", ask_user_question:"补充信息", present:"交付文件"
    };
    const money = x => typeof x==="number" ? "¥"+x.toLocaleString("zh-CN",{maximumFractionDigits:2}) : "";
    const memoCalls = new WeakMap();
    function describeCall(root) {
      if (!root || root.phase==="preparing") return;
      if (memoCalls.has(root)) return memoCalls.get(root);
      const name = root.call?.name || root.name || "";
      const oa = name.startsWith("mcp__yunfan_oa__"), kb = name.startsWith("weknora_");
      const id = oa ? name.slice("mcp__yunfan_oa__".length) : name;
      if (!Object.hasOwn(stages,id) || (!oa && !kb && !["present","ask_user_question","yunfan_check","yunfan_relax"].includes(id))) return;
      const system = oa ? "Biu-Work OA" : kb ? "知识库" : id==="present" ? "工作区" : id==="ask_user_question" ? "本人" : "Biu-Work";
      const settled = root.kind==="tool-result";
      const raw = root.content?.find(c=>c.type==="text")?.text || "";
      let body, args;
      try { body = JSON.parse(raw); } catch {}
      try { args = JSON.parse(root.call?.argsRaw || root.argsRaw); } catch {}
      const write = id==="submit_application" || id==="withdraw_application";
      const denied = root.isError && /denied|rejected|拒绝|取消/i.test([root.error?.code,raw.slice(0,200)].join(" "));
      const validNo = typeof body?.application_no === "string" && /^[A-Z]{2}-\d{8}-\d{3,}$/.test(body.application_no);
      const failed = root.isError || body?.ok===false || body?.error || (oa && (!body || (write && (body.ok!==true || !validNo))));
      const received = settled && !denied && !root.isError && (oa ? !!body : !!raw);
      const state = !settled ? "wait" : denied ? "cancel" : failed ? "fail" : "ok";
      let note = "";
      if (state==="ok") {
        if (id==="whoami") note=[body.姓名,body.部门,body.职级].filter(Boolean).join(" · ");
        if (id==="get_form_schema") note=body.name;
        if (id==="list_my_applications" && Array.isArray(body.applications)) note=body.applications.length+" 张单据";
        if (id==="query_expense_stats") note=[body.quarter,body.rows?.length+" 个部门"].join(" · ");
        if (id==="get_application" || write) note=[body.application_no,body.status].filter(Boolean).join(" · ");
        if (id==="weknora_search") note=args?.query;
        if (id==="weknora_read_document") note=raw.match(/^Document (.+?) \([0-9a-f-]+\)/i)?.[1] || "制度原文";
        if (id==="present") note=raw.split("\n").filter(s=>s.startsWith("Presented ")).map(s=>s.split("/").at(-1)).join("、");
        if (id==="yunfan_check") note=body?.合计元!=null ? money(body.合计元) : body?.费用分析 ? "核算部门差额" : body?.今天;
        if (id==="yunfan_check" && (body?.成交价元!=null || body?.优惠券总面额元!=null))
          note=[body.成交价元!=null && "成交价 "+money(body.成交价元),body.优惠券总面额元!=null && "券总面额 "+money(body.优惠券总面额元)].filter(Boolean).join(" · ");
        if (id==="yunfan_check" && Array.isArray(body?.报销期限?.逐日核对)) {
          const d=body.报销期限;
          note=["行程结束 "+d.行程结束日,"截止 "+d.截止日期,...d.逐日核对.map(x=>x.拟报销日+" "+x.结论)].join(" · ");
        }
      } else if (state==="fail") note = body?.violations?.map?.(x=>x.code).join("、") || "查看执行详情";
      const label=id==="yunfan_check" && !args?.lines && !args?.rows && !args?.quote && !args?.coupon ? "核对日期" : stages[id];
      const item={name,id,system,state,write,label,received,note:String(note||"").slice(0,120)};
      if (state==="ok" && oa && (write || id==="get_application") && validNo) {
        item.bill = {no:body.application_no,title:body.title||body.form||"OA 申请",status:body.status,
          owner:body.current_approver, amount:body.form_code==="LEAVE" || args?.form_code==="LEAVE" ? (body.amount!=null ? body.amount+" 天":"") : money(body.amount)};
      }
      if (state==="ok" && id==="get_form_schema" && typeof body.name==="string") item.form = body.name;
      if (id==="ask_user_question" && Array.isArray(body?.answers)) {
        item.note = body.answers.flatMap(a=>Array.isArray(a.selected)?a.selected:[]).join(" · ").slice(0,96);
      }
      if(id==="yunfan_relax" && !failed && Number.isInteger(body?.track)){item.plan=body;item.note=body.曲名+" · "+body.活动+" · "+body.minutes+" 分钟"}
      if (settled) memoCalls.set(root,item);
      return item;
    }
    function projectFlow(snapshot, turn) {
      const boundary = snapshot?.timeline.turns.get(turn);
      if (!boundary) return;
      const calls = [], nodes = snapshot.locations.getTurn(turn);
      for (const key of nodes) {
        const node = snapshot.nodes.get(key);
        if (node?.kind!=="tool-call") continue;
        const item = describeCall(node.data.root);
        if (item) calls.push(item);
      }
      if (!calls.some(c=>c.system==="Biu-Work OA" || c.system==="知识库" || c.id==="yunfan_check" || c.id==="yunfan_relax" || c.id==="present")) return;
      const closed = boundary.status==="closed", lastWrite = calls.findLast(c=>c.write);
      const bills = new Map(calls.filter(c=>c.bill).map(c=>[c.bill.no,c.bill]));
      const bill = lastWrite ? lastWrite.bill : bills.size===1 ? [...bills.values()][0] : undefined;
      const question = !closed && calls.some(c=>c.id==="ask_user_question" && c.state==="wait");
      const failed = calls.some(c=>c.state==="fail");
      const stopped = ["aborted","interrupted","error"].includes(boundary.end?.data?.reason?.kind);
      const status = stopped ? "任务中断" : question ? "等你补充" :
        lastWrite?.state==="wait" ? (closed?"结果待核实":"等待授权") :
        lastWrite?.state==="cancel" ? "已取消操作" : lastWrite?.state==="fail" ? "未获成功回执" :
        !closed ? "办理中" : failed ? "有异常" : lastWrite ? "已收到回执" :
        bill ? "已查到单据" : calls.some(c=>c.id==="present") ? "已交付" : "已查询";
      const form = calls.findLast(c=>c.form)?.form;
      const title = lastWrite?.id==="withdraw_application" ? "撤回申请" : form ||
        (calls.some(c=>c.id==="query_expense_stats") ? "费用分析" : calls.some(c=>c.id==="list_my_applications" || c.bill) ? "单据查询" :
        calls.some(c=>c.system==="知识库") ? "制度查询" : "办理记录");
      return {calls,bill,title,closed,status,failed:failed||stopped,readOnly:!lastWrite};
    }

    class BillReceipt extends React.Component {
      state={busy:false};
      refresh=async()=>{
        const {bill}=this.props;
        this.setState({busy:true});
        const result=await api("/application?no="+encodeURIComponent(bill.no));
        const data=result?.application;
        if (!result?.ok || !data?.status || data.application_no!==bill.no || (data.title && bill.title && data.title!==bill.title && bill.title!=="OA 申请")) {
          this.setState({busy:false,failed:true});
          return;
        }
        this.setState({busy:false,failed:false,status:data.status,owner:data.current_approver,time:new Date().toLocaleTimeString("zh-CN",{hour12:false})});
      };
      render(){
        const {bill,readOnly}=this.props, {busy,failed,status,owner,time}=this.state;
        return el("div",{className:"yf-bill"},
          el("div",null,el("b",null,bill.title),el("span",null,bill.amount)),
          el("div",null,el("button",{type:"button",onClick:()=>open(CFG.oaWeb+"/app/"+bill.no),title:"在 OA 中打开"},bill.no,icon(I.ext,13)),
            el("span",null,[readOnly?"已有单据":"本轮回执",bill.status,bill.owner].filter(Boolean).join(" · "))),
          el("div",null,el("span",{"aria-live":"polite"},failed ? "未查到最新状态，请核对当前账号或重试" :
            time ? [time+" 查询",status,owner].filter(Boolean).join(" · ") : readOnly ? "本轮未提交新单" : "以上为办理时的状态"),
            el("button",{type:"button",disabled:busy,onClick:this.refresh},icon(I.refresh,13),busy?"正在查询…":"查最新进度")));
      }
    }

    function FlowCard({model}) {
      const {calls,bill,title,status,closed,failed,readOnly}=model;
      const proposed=calls.findLast(c=>c.plan)
      if(proposed&&!calls.some(c=>c.write))return el("section",{className:"yf-flow"},el("strong",null,"午休时光　"+proposed.note),el("button",{type:"button",className:"yf-link",onClick:()=>showRest(proposed.plan)},"预览午休方案"))
      const groups = new Map();
      for (const call of calls) {
        const label = ({whoami:"核对资料", get_form_schema:"核对资料", weknora_search:"查制度",
          weknora_read_document:"查制度",weknora_list_knowledge_bases:"查制度",get_application:"查单据",
          list_my_applications:"查单据",yunfan_check:call.label==="核对日期"?"核对资料":"核算",present:"交付文件"})[call.id] || call.label;
        if (!groups.has(label) || groups.get(label)==="ok" || call.state==="fail") groups.set(label,call.state);
      }
      const summaries = ["Biu-Work OA","知识库"].map(s=>[s,calls.filter(c=>c.system===s && c.received).length]).filter(([,n])=>n);
      const states = {wait:closed?"待核实":"进行中",ok:"已返回",cancel:"未执行",fail:"异常"};
      return el("section",{className:"yf-flow","data-active":!closed?"true":undefined,"data-waiting":status==="等你补充"?"true":undefined,"aria-label":"办理进度"},
        el("header",null,el("span",{className:"yf-flow-mark"},icon(title.includes("出差")?I.plane:title.includes("制度")?I.book:I.doc,17)),
          el("strong",null,title),el("span",{role:"status",className:"yf-flow-status "+(failed?"warn":closed&&["已通过","已查询","已撤回","已查到单据","已交付","已收到回执"].includes(status)?"done":"")},status)),
        el("ol",null,[...groups].map(([label,state])=>el("li",{key:label,"data-phase":state,title:states[state]},
          el("i",null,state==="ok"?icon(["M5 12l4 4L19 6"],12):state==="wait"?"":"!"),label))),
        bill && el(BillReceipt,{key:bill.no,bill,readOnly}),
        el("details",null,el("summary",{title:"点开查看本轮工具记录及确认内容"},icon(I.plug,15),summaries.map(([s,n])=>s+" "+n+" 次").join("　") || "本轮操作",
          el("span",null,"调用记录",icon(I.right,13))),
          calls.map((c,i)=>el("div",{className:"yf-record",key:i,title:c.name},
            el("small",null,c.system),el("div",null,c.label,c.note && el("small",null,c.note), (c.system==="Biu-Work OA" || c.system==="知识库") && el("code",null,c.id)),el("small",{"data-phase":c.state},states[c.state])))));
    }
    // 每个问题各自订阅所在会话，回答流式更新时仅在业务状态改变后重绘。
    class FlowSeat extends React.Component {
      state={};
      componentDidMount() {
        this.host=this.anchor?.closest('[data-chat-flow-kind="user"]');
        if (!this.host || !this.props.source) return;
        this.refresh();
        this.stop=this.props.source.subscribe(this.refresh);
      }
      componentWillUnmount() {
        this.stop?.();
        const scope=this.host?.closest('[data-slot="conversation.chat.flow"]');
        const turn=Number(this.host?.dataset.chatTurn);
        scope?.querySelectorAll('[data-chat-turn="'+turn+'"].yf-muted-row').forEach(r=>r.classList.remove("yf-muted-row"));
      }
      refresh=()=>{
        try {
          const snapshot=this.props.source.getSnapshot();
          const turn=Number(this.host.dataset.chatTurn);
          if (!Number.isInteger(turn)) return;
          const model=projectFlow(snapshot,turn);
          const key=JSON.stringify(model);
          if (key!==this.keyValue) { this.keyValue=key; this.setState({model}); }
        } catch (error) {
          console.warn("[biu-work-flow]",error.name);
          this.keyValue=undefined;
          if(this.state.model) this.setState({model:null});
        }
      };
      render() {
        return el(React.Fragment,null, el("span",{hidden:true,ref:e=>{this.anchor=e;}}),
          this.host && this.state.model && portal(el(FlowCard,{model:this.state.model}),this.host));
      }
    }
    function flowSeat(props) { return el(FlowSeat,{source:props.flowSource,key:props.sessionId+"-"+props.messageId}); }

    // 宿主仍负责按钮、快捷键和授权。只排版写入守卫按实际参数生成的文本。
    function layoutApproval(source) {
      const text=source.textContent, existing=source.parentElement.querySelector(".yf-auth");
      if (existing?.dataset.hash===text) return;
      existing?.remove();
      source.classList.remove("yf-auth-original");
      const [title,...rows]=text.split("\n");
      if (!title.startsWith("Biu-Work OA · ") || rows.length<2) return;
      const node=(tag,content)=>{
        const e=document.createElement(tag);
        if(content!=null) e.textContent=content;
        return e;
      };
      const box=node("div"), head=node("header",title), fields=node("dl");
      box.className="yf-auth";
      box.dataset.hash=text;
      const foot=rows.pop();
      for(const line of rows) {
        const separator=line.indexOf("　");
        if(separator===-1) return;
        const key=line.slice(0,separator), value=line.slice(separator+1);
        if (key==="合计" && /^¥ [0-9.,]+$/.test(value) && !head.querySelector("b")) {
          head.append(node("b",value)); continue;
        }
        const pair=node("div");
        if (value.length>12 || ["事由","原因","说明","超标说明"].includes(key)) pair.className="wide";
        pair.append(node("dt",key),node("dd",value));
        fields.append(pair);
      }
      box.append(head,fields,node("footer",foot));
      source.after(box);
      source.classList.add("yf-auth-original");
    }

    function showQuestionContext(row,waiting) {
      const button=row.querySelector(".yf-explain");
      if (!waiting) {
        row.classList.remove("yf-preview");
        button?.remove();
        return;
      }
      if (button || row.textContent.length<260 || row.querySelector("[data-streaming]")) return;
      const text=row.querySelector('[class*="_markdown"]');
      if (!text || text.textContent.length<260) return;
      const toggle=document.createElement("button");
      toggle.type="button";
      toggle.className="yf-reading-action yf-explain";
      const expand=value=>{
        row.classList.toggle("yf-preview",!value);
        toggle.setAttribute("aria-expanded",String(value));
        toggle.textContent=value?"收起说明":"查看依据与明细";
      };
      toggle.onclick=()=>expand(toggle.getAttribute("aria-expanded")!=="true");
      row.append(toggle);
      expand(false);
    }

    function syncRows(card) {
      const scope=card.closest('[data-slot="conversation.chat.flow"]');
      const turn=Number(card.closest("[data-chat-turn]")?.dataset.chatTurn);
      if (!scope || !Number.isInteger(turn)) return;
      const details=card.querySelector("details");
      if (!details) return;
      if (!details.ontoggle) details.ontoggle=()=>syncRows(card);
      for (const row of scope.querySelectorAll(':scope > [data-chat-turn="'+turn+'"]')) {
        const kind=row.dataset.chatFlowKind;
        if (kind==="assistant-step") showQuestionContext(row,card.dataset.waiting==="true" && !details.open);
        const process=kind==="turn-process" || (card.dataset.active && row.hasAttribute("data-step-process") && !row.querySelector('[data-state="error"]'));
        const answered=kind==="question-reply" && row.querySelector('[data-reply-outcome="answered"]');
        row.classList.toggle("yf-muted-row",!details.open && !!(process || (answered&&!card.dataset.active)));
      }
    }
    function copyQuote(block) {
      const button=document.createElement("button");
      button.type="button";button.className="yf-quote-copy";
      block.dataset.yfQuote=/主管/.test(block.previousElementSibling?.textContent||"") ? "给主管的说明" : "可复制文案";
      button.textContent="复制文案";
      button.onclick=async()=>{
        const text=Array.from(block.children).filter(e=>e!==button).map(e=>e.innerText).join("\n");
        try { await navigator.clipboard.writeText(text);button.textContent="已复制"; }
        catch { button.textContent="请选中文字复制"; }
        setTimeout(()=>{button.textContent="复制文案";},1800);
      };
      block.append(button);
    }
    function presentBusiness(root) {
      for (const card of root.querySelectorAll(".yf-flow")) syncRows(card);
      for (const quote of root.querySelectorAll('[data-chat-flow-kind="assistant-step"] blockquote')) {
        if (!quote.querySelector(".yf-quote-copy") && quote.querySelector("p") && /主管|说明|文案|复制|消息/.test(quote.previousElementSibling?.textContent || "")) copyQuote(quote);
      }
      for (const button of root.querySelectorAll("[data-question-key] footer button")) {
        if(button.textContent.trim()==="提交") {
          const walk=document.createTreeWalker(button,NodeFilter.SHOW_TEXT);
          let node;
          while ((node=walk.nextNode())) if(node.nodeValue.trim()==="提交") node.nodeValue="确认回答";
        }
      }
      for (const source of root.querySelectorAll('[data-approval-scroll] [class*="_headline"]')) layoutApproval(source);
      // 长答复只折叠已结束的分节说明，保留首段、风险提示、主管文案和附件。
      const selector='[data-chat-flow-kind="assistant-step"]:not([data-turn-process-member]) [class*="_markdown"][data-text-interaction-source]';
      for (const body of root.querySelectorAll(selector)) {
        if(body.querySelector(".yf-reading-action") || body.textContent.length<420) continue;
        const row=body.closest("[data-chat-turn]");
        const scope=row?.closest('[data-slot="conversation.chat.flow"]');
        const turn=Number(row?.dataset.chatTurn);
        if(!scope?.querySelector('[data-turn-tail="'+turn+'"]') ||
            !scope.querySelector('[data-chat-flow-kind="user"][data-chat-turn="'+turn+'"] .yf-flow')) continue;
        const children=Array.from(body.children);
        const section=el=>el.matches("h1,h2,h3,h4") || /^[一二三四五六七八九十]+、/.test(el.textContent.trim());
        if(children.filter(section).length<3) continue;
        let keep=false;
        const fold=[];
        for (const [i,child] of children.entries()) {
          if(section(child)) keep=/风险|异常|失败|退回|驳回|注意|需要你确认|缺少|待确认/.test(child.textContent);
          if(i>0 && !keep && !child.matches("blockquote") && !/风险|已逾期|驳回|未通过|失败|拒绝|不合规/.test(child.textContent)) fold.push(child);
        }
        if(fold.length<3) continue;
        const toggle=document.createElement("button");
        toggle.type="button"; toggle.className="yf-reading-action";
        const set=expanded=>{
          body.classList.toggle("yf-fold-report",!expanded);
          toggle.setAttribute("aria-expanded",String(expanded));
          toggle.textContent=expanded?"收起完整说明":"展开完整说明";
        };
        toggle.onclick=()=>set(toggle.getAttribute("aria-expanded")!=="true");
        fold.forEach(c=>c.classList.add("yf-later"));
        body.append(toggle);
        set(false);
      }
    }


    function describeTools(root) {
      for (const span of root.querySelectorAll('[data-disclosure-row] [class*="_summary"] > span')) {
        const [name,...details] = span.textContent.split(" · ");
        if (!Object.hasOwn(toolNames,name)) { span.removeAttribute("data-yf-label"); continue; }
        const detail = details.join(" · ");
        const form = { TRIP:"出差申请", TRAVEL_EXPENSE:"差旅报销", COUPON:"优惠券发放", SEAL:"合同用印", DISCOUNT:"报价折扣", LEAVE:"请假调休" };
        const suffix = Object.hasOwn(form,detail) ? form[detail] : detail;
        span.dataset.yfLabel = toolNames[name] + (!suffix || suffix==="{}" ? "" : " · " + suffix);
        span.title = name;
      }
    }
    function retext(root) {
      presentBusiness(root);
      describeTools(root);
      officeSuggestions(root);
      for (const scope of root.querySelectorAll('[data-testid="task-manager-page"] :is(h1,h2,[role="status"]), [data-slot="sidebar.session.action"], [data-sidebar-workspace-header], [class*="_panelTitle"], [class*="_sessionOverflowButton"], [class*="_workspaceLabel"], [data-composer-placeholder]')) {
        const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) {
          const v = n.nodeValue.trim();
          if (!v) continue;
          if (Object.hasOwn(TEXT, v)) { n.nodeValue = n.nodeValue.replace(v, TEXT[v]); continue; }
          for (const [re, to] of TEXT_RE) if (re.test(v)) n.nodeValue = n.nodeValue.replace(v, v.replace(re, to));
        }
      }
      root.querySelectorAll("[placeholder],[data-placeholder],[aria-placeholder]").forEach((e) => ["placeholder", "data-placeholder", "aria-placeholder"].forEach((a) => {
        const v = e.getAttribute(a); if (v && Object.hasOwn(TEXT, v)) e.setAttribute(a, TEXT[v]);
      }));
      root.querySelectorAll('[class*="_panelTitle"]').forEach((t) => { if (["插件", "更多"].includes(t.textContent.trim())) { const r = t.closest('[class*="_panelEntry"]') || t.closest("button"); if (r) r.classList.add("yf-hide"); } });
      root.querySelectorAll('[class*="_sessionRow"]').forEach((r) => { const t = r.querySelector('[class*="_title"]'); r.classList.toggle("yf-hide", !!t && ["新建任务", "新会话"].includes(t.textContent.trim())); });
      root.querySelectorAll('[class*="_heroWorkspaceRow"] [class*="_seatLabel"]').forEach((t) => { const a = t.closest('[class*="_menuAnchor"]'); if (a) a.classList.add("yf-hide"); });
      root.querySelectorAll('[data-approval-scroll] [class*="_headline"]').forEach(n => {
        n.classList.toggle("yf-check", n.textContent.startsWith("Biu-Work OA · "));
      });
      if (document.title !== "Biu-Work") document.title = "Biu-Work";
    }
    let restFrame, restReady=false, nextPlan,oldFocus,smallRest=false
    function restSize(mini){
      if(!restFrame)return
      smallRest=mini
      restFrame.style.cssText="position:fixed;z-index:100000;border:0;background:#f6f8f4;display:block;"+(mini?
        "top:10px;right:12px;width:min(310px,93vw);height:60px;border-radius:20px;box-shadow:0 6px 26px #173b3830":
        "inset:0;width:100%;height:100%;height:100dvh")
    }
    const tellRest=(type,plan)=>restFrame?.contentWindow?.postMessage({type,plan},location.origin)
    function showRest(plan){
      if(document.querySelector('[data-approval-key]')){alert('请先在原任务中处理或取消本次授权。');return}
      if(plan&&Number.isInteger(plan.track))nextPlan={track:plan.track,game:plan.game,minutes:plan.minutes}
      if(!restFrame){
        oldFocus=document.activeElement;restReady=false
        restFrame=document.createElement('iframe')
        restFrame.title='午休时光';restFrame.id='biu-work-break-frame'
        restFrame.setAttribute('allow','autoplay');restFrame.referrerPolicy='no-referrer'
        restFrame.src='/api/yunfan/rest/index.html#work'
        const opening=restFrame
        opening.style.visibility='hidden'
        setTimeout(()=>{
          if(restFrame!==opening||restReady)return
          opening.remove();restFrame=null;nextPlan=null;oldFocus?.focus?.({preventScroll:true})
          alert('午休资源加载失败，请稍后重试。办公任务已保留。')
        },6000)
        document.body.append(restFrame)
      }
      restSize(false)
      if(restReady){tellRest(nextPlan?'recommend':'expand',nextPlan);nextPlan=null}
    }
    function restMessage(e){
      if(!restFrame||e.origin!==location.origin||e.source!==restFrame.contentWindow||e.data?.source!=='biu-work-break')return
      switch(e.data.action){
        case 'ready':restReady=true;restFrame.style.visibility='visible';if(nextPlan){tellRest('recommend',nextPlan);nextPlan=null}break
        case 'fold':restSize(true);oldFocus?.focus?.({preventScroll:true});break
        case 'expand':restSize(false);break
        case 'close':restFrame.remove();restFrame=null;restReady=false;nextPlan=null;oldFocus?.focus?.({preventScroll:true});break
      }
    }
    function restNav(){
      if(restFrame&&!smallRest&&document.querySelector('[data-approval-key]'))tellRest('fold')
    }

    let observer = null;
    function startRetext() {
      if (observer || typeof MutationObserver === "undefined") return;
      let pending = false;
      const run = () => { pending = false; try { retext(document.body); restNav(); } catch {} };
      observer = new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(run); } });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "data-placeholder", "aria-placeholder", "data-waiting", "data-active"] });
      run();
    }

    const inject = ["slots", "uiWorkspace", "uiConversation", "sessions"];
    function apply(ctx) {
      workspace = ctx.uiWorkspace;
      window.addEventListener("message",restMessage); ensureStyles(); startRetext();
      const safe = (fn) => { try { fn(); } catch (e) { console.warn("[biu-work-brand]", e); } };
      const reg = (slot, spec, C) => safe(() => ctx.slots.inject(slot, () => ctx.slots.register(Object.assign({ name: slot }, spec), C)));
      reg("conversation.chat.user-actions", {
        id:"biu-workflow",
        inject: sessionId=>{
          const binding=ctx.sessions.binding(sessionId);
          return { flowSource:binding && ctx.uiConversation.binding(binding).target("chat") };
        }
      },flowSeat);
      reg("sidebar.brand.mark", {}, SidebarMark);
      reg("sidebar.brand.name", {}, SidebarName);
      reg("conversation.hero.brand.mark", {}, HeroMark);
      reg("conversation.header.leading", {}, Header);
      reg("sidebar.footer.action", { id: "biu-work-identity", order: 1 }, IdentitySlot);
      const nav = (id, label, order, ic, C) => {
        reg("sidebar.panellist", { id, order, label: () => label }, navIcon(ic));
        reg("main", { key: id, inject: () => ({}) }, page(C));
      };
      nav("biu-work-connectors", "连接器", 1, "plug", Connectors);
      nav("biu-work-apps", "我的单据", 2, "doc", AppsPage);
      nav("biu-work-kb", "资料库", 3, "book", KbPage);
      nav("biu-work-skills", "技能", 4, "spark", SkillsPage);
      ctx.effect && ctx.effect(() => () => { window.removeEventListener("message",restMessage);restFrame?.remove();document.getElementById("biu-work-break-open")?.remove();if (observer) { observer.disconnect(); observer = null; } document.getElementById("biu-work-brand-style")?.remove(); }, "biu-work-brand: retext");
    }
    module.exports.apply = apply; module.exports.inject = inject;
    return module.exports;
  },
});
