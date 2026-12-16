// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xe,Bs}from"./chunk-e54b0xqx.js";import{by,$ye}from"./chunk-a47n0g33.js";import{tm,RG,ve,YIo,lCl}from"./chunk-jrabtc4a.js";import{Zc,Qa,vn,S,zt,Ryt}from"./chunk-v1kyay09.js";import{r}from"./chunk-yqe5b9pc.js";import{t}from"./chunk-6h7haswc.js";import{q9t}from"./chunk-tece53qa.js";import{Ee,ra}from"./chunk-n4mqz0z6.js";import{Zp,muc,Iu}from"./chunk-rj7j1d01.js";import{YRs}from"./chunk-e87mrgwm.js";import{Qcl,Cfe}from"./chunk-qzxj00db.js";import{Qv}from"./chunk-mwmz1mec.js";import{SSt,Koc,g4n}from"./chunk-crkfqaak.js";import{El}from"./chunk-7nvhjre8.js";import{Qm}from"./chunk-cy5442w0.js";import{w6,$Gn}from"./chunk-630bab41.js";import{Ad}from"./chunk-w3whry2t.js";import{Do}from"./chunk-7vwxrsmt.js";import{b}from"./chunk-rrfbwyvc.js";var d="force";function cps(){try{if(Qv())return!1;if(Ee()!=="firstParty")return!1;let e=Cfe("ENABLE_TOOL_SEARCH");if(e===d)return!0;if(Qcl()!==d)return!1;if(xe(Cfe("CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS")))return!1;return e===void 0||!E(e)}catch(e){return t(`isToolSearchForceOverride: settings read failed: ${e}`,{level:"error"}),!1}}function E(e){if(e.startsWith("auto:")){let o=by(e.slice(5));return!isNaN(o)&&o>=100}return Bs(e)}function YYa(){return!Qa()&&w6()&&ra()}function XYa(){try{return Qv()&&!r.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS&&!YIo()&&SSt("allow_tool_search")===!0&&Koc()&&YYa()&&(Qm()==="hosted_worker"?!Ad()&&muc():Qm()==="none"&&!r.CLAUDE_CODE_REMOTE)}catch(e){return t(`isToolSearchAllowedUnderCompliance: ${e}`,{level:"error"}),!1}}function Ski(){let e=g4n(),o=Qv()||(YIo()||e&&!YRs())&&$Gn();if(o)lCl();return o}function qir(){return Ski()?!XYa():r.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS&&!cps()}var T='ToolSearch with query "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp"'.replace(/"$/,',mcp__claude-in-chrome__browser_batch"');function p(e){return e.replace('ToolSearch with query "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp"',T)}var _="Add task-specific tools to the same call when the task obviously needs them: read_console_messages / read_network_requests for debugging, form_input for forms, gif_creator for recordings, javascript_tool for page scripting.",m=`# Claude in Chrome browser automation

You have access to browser automation tools (mcp__claude-in-chrome__*) for interacting with web pages in Chrome. Follow these guidelines for effective browser automation.`,y=`## Loading deferred tools

If the mcp__claude-in-chrome__* tools are deferred (must be loaded via ToolSearch before use), load every tool you expect to need in ONE ToolSearch call \u2014 the select query accepts a comma-separated list \u2014 never one call per tool. Start with the core set:

${'ToolSearch with query "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp"'}

${_}`,h=`## GIF recording

When performing multi-step browser interactions that the user may want to review or share, use mcp__claude-in-chrome__gif_creator to record them.

You must ALWAYS:
* Capture extra frames before and after taking actions to ensure smooth playback
* Name the file meaningfully to help the user identify it later (e.g., "login_process.gif")

## Console log debugging

You can use mcp__claude-in-chrome__read_console_messages to read console output. Console output may be verbose. If you are looking for specific log entries, use the 'pattern' parameter with a regex-compatible pattern. This filters results efficiently and avoids overwhelming output. For example, use pattern: "[MyApp]" to filter for application-specific logs rather than reading all console output.

## Alerts and dialogs

IMPORTANT: Do not trigger JavaScript alerts, confirms, prompts, or browser modal dialogs through your actions. These browser dialogs block all further browser events and will prevent the extension from receiving any subsequent commands. Instead, when possible, use console.log for debugging and then use the mcp__claude-in-chrome__read_console_messages tool to read those log messages. If a page has dialog-triggering elements:
1. Avoid clicking buttons or links that may trigger alerts (e.g., "Delete" buttons with confirmation dialogs)
2. If you must interact with such elements, warn the user first that this may interrupt the session
3. Use mcp__claude-in-chrome__javascript_tool to check for and dismiss any existing dialogs before proceeding

If you accidentally trigger a dialog and lose responsiveness, inform the user they need to manually dismiss it in the browser.

## Avoid rabbit holes and loops

When using browser automation tools, stay focused on the specific task. If you encounter any of the following, stop and ask the user for guidance:
- Unexpected complexity or tangential browser exploration
- Browser tool calls failing or returning errors after 2-3 attempts
- No response from the browser extension
- Page elements not responding to clicks or input
- Pages not loading or timing out
- Unable to complete the browser task despite multiple approaches

Explain what you attempted, what went wrong, and ask how the user would like to proceed. Do not keep retrying the same failing browser action or explore unrelated pages without checking in first.

## Tab context and session startup

IMPORTANT: At the start of each browser automation session, call mcp__claude-in-chrome__tabs_context_mcp first to see which tabs you can use, not every tab the user has open.

Never reuse tab IDs from a previous/other session. Follow these guidelines:
1. Only reuse an existing tab if the user explicitly asks to work with it
2. Otherwise, create a new tab with mcp__claude-in-chrome__tabs_create_mcp
3. If a tool returns an error indicating the tab doesn't exist or is invalid, call tabs_context_mcp to get fresh tab IDs
4. When a tab is closed by the user or a navigation error occurs, call tabs_context_mcp to see what tabs are available`,O=`${m}

${y}

${h}`,w=`${m}

${h}`,Nzd=`**IMPORTANT: If the Chrome browser tools are deferred (must be loaded via ToolSearch before use), load them with ToolSearch before calling them, and batch every tool you expect to need into ONE ToolSearch call (the select query accepts a comma-separated list). Do NOT load tools one at a time; each separate ToolSearch call wastes a full round-trip.**

Start a browser task whose tools are not yet loaded with a single call loading the core set:

ToolSearch with query "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp"

${_} Only issue a second ToolSearch if the task later needs a tool you did not anticipate.`,Fzd="If the user refers to a tab or page they already have open, also load mcp__claude-in-chrome__request_user_tab.";function Jfn(e){return e?O:w}function wki(e,o){let n=/^claude-([a-z]+)-(\d+(?:-\d+)*)$/.exec(e),s=n?.[1],a=n?.[2];if(!s||!a)return!1;let l=o.find(([i])=>i===s)?.[1];if(!l)return!1;let u=a.split("-").map(Number);for(let i=0;i<Math.max(u.length,l.length);i++){let f=(u[i]??0)-(l[i]??0);if(f!==0)return f>0}return!0}function JYa(e){if(!e.startsWith("auto:"))return null;let o=e.slice(5),n=by(o);if(isNaN(n))return t(`Invalid ENABLE_TOOL_SEARCH value "${e}": expected auto:N where N is a number.`),null;return Math.max(0,Math.min(100,n))}function C(e){if(!e)return!1;return e==="auto"||e.startsWith("auto:")}function pge(){if(qir())return"standard";if(cps())return"tst";let e=process.env.ENABLE_TOOL_SEARCH,o=e?JYa(e):null;if(o===0)return"tst";if(o===100)return"standard";if(C(e))return"tst-auto";if(xe(e))return"tst";if(Bs(e))return"standard";return"tst"}var A=["claude-3-opus","claude-3-sonnet","claude-3-haiku","claude-3-5-sonnet","claude-3-5-haiku","claude-3-7-sonnet"],R=[["opus",[4,5]],["sonnet",[4,5]],["haiku",[4,5]]];function uxe(e){if(Ee()!=="vertex")return!1;let o=Do(e).replace(/[@-]\d{8}$/,"");if(/^claude-3(-|$)/.test(o))return!0;return/^claude-(opus|sonnet|haiku)-\d/.test(o)&&!wki(o,R)}function x(){try{let e=S("tengu_tool_search_unsupported_models",null);if(Array.isArray(e))return e}catch{}return A}var c=[];function L(e){if(!b(e))return e;let o=tm(),n=o!==void 0?o:RG();if(typeof n==="string"){let s=n.toLowerCase();for(let a of Object.keys(e))if(a!=="*"&&a.length>0&&s.includes(a.toLowerCase()))return e[a]}return e["*"]}function h$(){let e=new Set;try{let o=L(S("tengu_non_deferrable_builtins",null));if(Array.isArray(o)){for(let n of o)if(typeof n==="string")e.add(n)}}catch{}try{let o=Ryt("non_deferrable_builtins");if(Array.isArray(o)){for(let n of o)if(typeof n==="string")e.add(n)}}catch{}if(e.size===0)return c;return[...e]}function $zd(){return zt("tengu_shiny_stardust",!1)}var g=new Map,QYa=400;function Yir(){let e=zt("tengu_snug_nautilus",null);if(typeof e!=="object"||e===null||!("whenToUse"in e)||e.whenToUse!==!0)return{whenToUse:!1,defer:c,sentences:g};return{whenToUse:!0,defer:"defer"in e&&Array.isArray(e.defer)?e.defer.filter((o)=>typeof o==="string"):c,sentences:"sentences"in e&&typeof e.sentences==="object"&&e.sentences!==null?new Map(Object.entries(e.sentences).flatMap(([o,n])=>{let s=q9t(n);return s!==null&&s.length<=QYa?[[o,s]]:[]})):g}}var v="tengu_drifting_heron";function Uzd(){return zt(v,!0)!==!1}function Bzd(e){return ve()&&e(tm())}var N="tengu_fancy_milner";function bki(){return Zc()&&zt(N,!0)!==!1}function lGn(e){let o=e.toLowerCase(),n=x();for(let s of n)if(o.includes(s.toLowerCase()))return!1;return!0}function mge(e){if(lGn(e))return!0;let o=S("tengu_swift_pelican",null);return Ee()==="firstParty"&&Array.isArray(o)&&$ye(e,o)}function Pgt(e){let o=p(e);return o!==e&&zt("tengu_tranquil_starlight",!1)?o:e}function QS(){let e=pge();if(e==="standard"){if(El().claim("tool_search_optimistic_decision"))t(`[ToolSearch:optimistic] mode=${e}, ENABLE_TOOL_SEARCH=${r.ENABLE_TOOL_SEARCH}, result=false`);return!1}if(El().claim("tool_search_optimistic_decision"))t(`[ToolSearch:optimistic] mode=${e}, ENABLE_TOOL_SEARCH=${r.ENABLE_TOOL_SEARCH}, result=true`);return!0}function kki(){return S("tengu_surface_failed_mcp_servers",!0)}function dGn(){let e=r.CLAUDE_CODE_SORTED_OTTER;if(e!==void 0)return e;return S("tengu_sorted_otter",!1)}function jzd(){let{value:e,source:o}=vn("tengu_precious_koala","off"),n=typeof e==="string"?e.trim().toLowerCase():e,s=Zp();return{inForce:n==="everywhere"||n==="hosted"&&s,flagSource:o,coworkSurface:s}}function Wzd(){return S("tengu_modular_marble",!1)===!0}function Gzd(){return Iu()&&S("tengu_sunny_perlis",!1)===!0}
export{cps,YYa,XYa,Ski,qir,Nzd,Fzd,Jfn,wki,JYa,pge,uxe,h$,$zd,QYa,Yir,Uzd,Bzd,bki,lGn,mge,Pgt,QS,kki,dGn,jzd,Wzd,Gzd};
