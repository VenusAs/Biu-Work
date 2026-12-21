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
`;
    function ensureStyles() {
      if (document.getElementById("biu-work-brand-style")) return;
      const s = document.createElement("style"); s.id = "biu-work-brand-style"; s.textContent = CSS; document.head.appendChild(s);
    }
    const api = (p) => fetch("/api/yunfan" + p, { credentials: "same-origin" }).then((r) => r.json()).catch(() => ({ ok: false }));
    const open = (url) => { try { window.open(url, "_blank", "noopener"); } catch {} };
    let CFG = { oaWeb: "http://118.24.193.151:8001", kbWeb: "http://118.24.193.151:8002" };
    api("/config").then((c) => { if (c && c.ok) CFG = c; });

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
        el("strong", null, "Biu-Work"), el("span", null, "企业版"),
        el("div", { className: "yf-actions" },
          el("button", { type: "button", onClick: () => goNav("我的单据") }, icon(I.doc, 15), "我的单据"),
          el("button", { type: "button", onClick: newTask }, icon(I.plus, 16), "新建任务")));
    }

    // 快捷入口仅填入草稿，发送和后续确认都交给宿主处理。
    function fillComposer(text) {
      const ed = document.querySelector('[data-content-phase="hero"] [data-composer-seat] [contenteditable="true"], [data-content-phase="hero"] [data-composer-seat] textarea');
      if (!ed || ed.disabled) return;
      ed.focus();
      if (ed.tagName === "TEXTAREA") {
        const value = ed.value.trim() ? ed.value + "\n" + text : text;
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(ed, value);
        ed.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        const range = document.createRange();
        range.selectNodeContents(ed);
        range.collapse(false);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        document.execCommand("insertText", false, (ed.innerText.trim() ? "\n" : "") + text);
      }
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
        const task = ([label, ic, text], pill) => el("button", { type: "button", key: ic, onClick: () => fillComposer(text), "aria-label": label, title: text },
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
              el("button", { className: "yf-suggestion", type: "button", onClick: () => fillComposer(SUGGESTIONS[question]) },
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
            action("grid", "打开 OA 工作台", () => open(CFG.oaWeb + "/workbench")),
            action("shelf", "打开公司知识库", () => open(CFG.kbWeb))),
          el("button", { type: "button", className: "yf-id", title: "打开 OA 工作台", onClick: () => open(CFG.oaWeb + "/workbench") },
            el("span", { className: "yf-av" }, name.slice(-1), me && el("i")),
            el("span", { className: "yf-idt" }, el("b", null, name), el("span", null, line)), icon(I.ext, 14)));
      }
    }
    function IdentitySlot() { return el(Identity); }


    // ============ 我的单据 ============
    const STATUS = { "审批中": "s1", "已通过": "s2", "已驳回": "s3", "已撤回": "s4" };
    class AppsPage extends React.Component {
      constructor(p) { super(p); this.state = { items: null, tab: "全部" }; this.load = this.load.bind(this); }
      componentDidMount() { this.load(); }
      load() { this.setState({ items: null }); api("/applications").then((r) => this.setState({ items: r.items || [], error: !r.ok })); }
      render() {
        ensureStyles();
        const items = this.state.items;
        const tabs = ["全部", "审批中", "已通过", "已驳回", "已撤回"];
        const count = (t) => (items || []).filter((a) => t === "全部" || a.status === t).length;
        const shown = (items || []).filter((a) => this.state.tab === "全部" || a.status === this.state.tab);
        return el("div", { className: "yf-page" },
          el("div", { className: "yf-head" },
            el("div", null, el("h1", null, "我的单据", el("span", null, "审批中心"))),
            el("div", { className: "yf-acts" },
              el("button", { className: "yf-btn", disabled: items === null, onClick: this.load }, icon(I.refresh, 15), "刷新"),
              el("button", { className: "yf-btn pri", onClick: () => open(CFG.oaWeb + "/apply") }, icon(I.plus, 16), "发起申请"))),
          el("div", { className: "yf-tabs" }, tabs.map((t) => el("button", { key: t, className: "yf-tab" + (this.state.tab === t ? " on" : ""), onClick: () => this.setState({ tab: t }) }, t, el("i", null, items ? `(${count(t)})` : "")))),
          items === null ? el("div", { className: "yf-empty" }, "正在从 OA 读取…") :
          this.state.error ? el("div", { className: "yf-empty" }, "暂时无法连接 OA，请点击刷新重试。") :
          shown.length === 0 ? el("div", { className: "yf-empty" }, this.state.tab === "全部" ? "暂无单据" : "暂无" + this.state.tab + "的单据") :
          el("div", { className: "yf-list" }, shown.map((a) => el("a", { key: a.application_no, className: "yf-row", href: CFG.oaWeb + "/app/" + encodeURIComponent(a.application_no), target: "_blank", rel: "noopener" },
            el("div", { className: "yf-r1" }, el("span", { className: "yf-rt", title: a.title }, a.title), el("span", { className: "yf-st " + (STATUS[a.status] || "s4") }, a.status)),
            el("div", { className: "yf-rd" }, a.form + (a.status === "审批中" && a.current_approver ? "　·　当前在 " + a.current_approver : a.dates ? "　·　" + a.dates : "")),
            el("div", { className: "yf-r3" }, el("span", null, a.application_no + "　" + (a.submitted_at || "").slice(0, 16)),
              el("b", null, a.form_code === "LEAVE" ? (a.amount ? a.amount + " 天" : "") : a.amount ? "¥ " + Number(a.amount).toLocaleString("zh-CN") : ""))))));
      }
    }

    // ============ 知识库 ============
    class KbPage extends React.Component {
      constructor(p) { super(p); this.state = { libs: null, lib: 0, doc: null, chunks: null }; }
      componentDidMount() { this.load(); }
      load = async () => {
        this.setState({ error: false, libs: null });
        const r = await api("/kb");
        this.setState({ libs: r.libraries || [], error: !r.ok });
      };
      async pick(doc) {
        this.setState({ doc, chunks: null, failed: false });
        const result = await api("/kb/chunks?id=" + encodeURIComponent(doc.id));
        this.setState(state => state.doc === doc ? { chunks: result.chunks || [], failed: !result.ok } : null);
      }
      render() {
        ensureStyles();
        const libs = this.state.libs || [];
        const lib = libs[this.state.lib];
        const total = libs.reduce((n, l) => n + l.docs.length, 0);
        return el("div", { className: "yf-page" },
          el("div", { className: "yf-head" },
            el("div", null, el("h1", null, "资料库", el("span", null, "公司制度")),
              el("p", null, this.state.error ? "无法连接知识库" : this.state.libs ? `${libs.length} 个知识库 · ${total} 篇文档，制度以现行文件为准。` : "正在读取知识库…")),
            el("div", { className: "yf-acts" }, el("button", { className: "yf-btn pri", onClick: () => open(CFG.kbWeb) }, "管理知识库"))),
          this.state.error ? el("button", { className: "yf-btn", onClick: this.load }, "重新加载") :
          el("div", { className: "yf-kb" },
            el("div", { className: "yf-col" }, el("div", { className: "yf-ch" }, "知识库"),
              libs.map((l, i) => el("button", { type: "button", key: l.id, className: "yf-li" + (i === this.state.lib ? " on" : "") + (l.name.includes("废止") ? " arch" : ""), onClick: () => this.setState({ lib: i, doc: null, chunks: null }) }, l.name, el("em", null, l.docs.length)))),
            el("div", { className: "yf-col" }, el("div", { className: "yf-ch" }, lib ? lib.description || lib.name : "文档"),
              (lib ? lib.docs : []).map((d) => el("button", { type: "button", key: d.id, className: "yf-li" + (this.state.doc && this.state.doc.id === d.id ? " on" : ""), onClick: () => this.pick(d) }, d.title))),
            el("div", { className: "yf-col", key: this.state.doc?.id },
              el("div", { className: "yf-ch" }, this.state.doc ? `《${this.state.doc.title}》切片${this.state.chunks ? "（共 " + this.state.chunks.length + " 片）" : ""}` : "选择文档，查看内容切片"),
              this.state.doc && this.state.chunks === null ? el("div", { className: "yf-empty" }, "读取中…") : null,
              this.state.doc && this.state.failed ? el("button", { className: "yf-btn", onClick: () => this.pick(this.state.doc) }, "读取失败，点击重试") : null,
              (this.state.chunks || []).map((c) => el("div", { key: c.index, className: "yf-chunk" },
                el("h4", null, `第 ${Number(c.index) + 1} 片 · 第 ${c.start}–${c.end} 字`), el("pre", null, c.content))))));
      }
    }

    // ============ 技能 ============
    class SkillsPage extends React.Component {
      constructor(p) { super(p); this.state = { skills: null }; }
      componentDidMount() { api("/skills").then((r) => this.setState({ skills: (r && r.skills) || [] })); }
      render() {
        ensureStyles();
        const NAMES = { "biu-work-travel": "差旅办事流程", "biu-work-templates": "公司文件模板", "biu-work-redlines": "红线与合规" };
        const card = (ic, title, code, desc, pill, warn) => el("div", { className: "yf-card", key: title },
          el("div", { className: "yf-ct" }, el("span", { className: "yf-ric", style: { width: 30, height: 30, borderRadius: 8 } }, icon(I[ic], 16)),
            el("span", { style: { display: "flex", flexDirection: "column", minWidth: 0 } }, NAMES[(code || "").slice(1)] || title, code ? el("code", null, code) : null),
            pill ? el("span", { className: "yf-pill" + (warn ? " w" : "") }, pill) : null),
          el("div", { className: "yf-cd" }, desc));
        return el("div", { className: "yf-page" },
          el("div", { className: "yf-head" }, el("div", null, el("h1", null, "技能与连接"), el("p", null, "Biu-Work会根据任务自动选择技能。你也可以输入 / 手动调用。"))),
          el("div", { className: "yf-sec" }, "公司技能"),
          el("div", { className: "yf-grid" }, (this.state.skills || []).map((s) => card("spark", s.title, "/" + s.id, s.description, "已安装"))),
          el("div", { className: "yf-sec" }, "连接的公司系统"),
          el("div", { className: "yf-grid" },
            card("book", "公司知识库", null, "查制度、通知、操作指引。只读，回答必须给出处。", "只读"),
            card("doc", "Biu-Work OA", null, "查询身份和单据。提交或撤回申请前需要你确认，OA 会按公司制度校验。", "读写 · 需确认", true)),
          el("div", { className: "yf-sec" }, "通用能力"),
          el("div", { className: "yf-grid" },
            card("doc", "办公文档", null, "生成 Word、Excel、PPT，按公司模板排版，存到“Biu-Work产出”文件夹。"),
            card("cal", "定时任务", null, "让Biu-Work 定时帮你做事，比如每周一整理上周报销进度。")));
      }
    }

    const navIcon = (ic) => function Row() { return el("span", { style: { display: "inline-flex", width: 18, height: 18, alignItems: "center", justifyContent: "center" } }, icon(I[ic], 18)); };
    const page = (C) => function Page() { return el(C); };

    // ============ 文字与杂项 ============
    function retext(root) {
      for (const scope of root.querySelectorAll('[data-slot="sidebar.session.action"], [data-sidebar-workspace-header], [class*="_panelTitle"], [class*="_sessionOverflowButton"], [class*="_workspaceLabel"], [data-composer-placeholder]')) {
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
      if (document.title !== "Biu-Work") document.title = "Biu-Work";
    }
    let observer = null;
    function startRetext() {
      if (observer || typeof MutationObserver === "undefined") return;
      let pending = false;
      const run = () => { pending = false; try { retext(document.body); } catch {} };
      observer = new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(run); } });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "data-placeholder", "aria-placeholder"] });
      run();
    }

    const inject = ["slots"];
    function apply(ctx) {
      ensureStyles(); startRetext();
      const safe = (fn) => { try { fn(); } catch (e) { console.warn("[biu-work-brand]", e); } };
      const reg = (slot, spec, C) => safe(() => ctx.slots.inject(slot, () => ctx.slots.register(Object.assign({ name: slot }, spec), C)));
      reg("sidebar.brand.mark", {}, SidebarMark);
      reg("sidebar.brand.name", {}, SidebarName);
      reg("conversation.hero.brand.mark", {}, HeroMark);
      reg("conversation.header.leading", {}, Header);
      reg("sidebar.footer.action", { id: "biu-work-identity", order: 1 }, IdentitySlot);
      const nav = (id, label, order, ic, C) => {
        reg("sidebar.panellist", { id, order, label: () => label }, navIcon(ic));
        reg("main", { key: id, inject: () => ({}) }, page(C));
      };
      nav("biu-work-apps", "我的单据", 2, "doc", AppsPage);
      nav("biu-work-kb", "资料库", 3, "book", KbPage);
      nav("biu-work-skills", "技能", 4, "spark", SkillsPage);
      ctx.effect && ctx.effect(() => () => { if (observer) { observer.disconnect(); observer = null; } document.getElementById("biu-work-brand-style")?.remove(); }, "biu-work-brand: retext");
    }
    module.exports.apply = apply; module.exports.inject = inject;
    return module.exports;
  },
});
