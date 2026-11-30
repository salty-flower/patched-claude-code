// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{De,pi}from"./chunk-qapb48jn.js";import{kf,k1,Ve,Itr,Wxa}from"./chunk-kpsx6rkm.js";import{wu,Ja,On,w,zt,M8t}from"./chunk-6bm6jz2w.js";import{ug,Kwe}from"./chunk-8q1xh8ej.js";import{s}from"./chunk-xc5r471z.js";import{t}from"./chunk-625sh1p3.js";import{KHt}from"./chunk-ahbn20h1.js";import{jm,vW,wf}from"./chunk-3h03n3jx.js";import{b2o}from"./chunk-rkap53dk.js";import{Fh}from"./chunk-r1abt1gf.js";import{g_a,Hre}from"./chunk-xygbzv11.js";import{be}from"./chunk-wkjwe08f.js";import{kk}from"./chunk-xv20h9sv.js";import{p7t,VXl,ITn}from"./chunk-v3w532z1.js";import{rl}from"./chunk-dw82wams.js";import{Zg}from"./chunk-1m3s6b8x.js";import{pfe,FDo}from"./chunk-yhfyhnea.js";import{br}from"./chunk-ehxkbvfn.js";import{E}from"./chunk-jy8bh45d.js";var d="force";function NDo(){try{if(kk())return!1;if(be()!=="firstParty")return!1;let e=Hre("ENABLE_TOOL_SEARCH");if(e===d)return!0;if(g_a()!==d)return!1;if(De(Hre("CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS")))return!1;return e===void 0||!b(e)}catch(e){return t(`isToolSearchForceOverride: settings read failed: ${e}`,{level:"error"}),!1}}function b(e){if(e.startsWith("auto:")){let o=ug(e.slice(5));return!isNaN(o)&&o>=100}return pi(e)}function mJi(){return!Ja()&&pfe()}function hJi(){try{return kk()&&!s.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS&&!Itr()&&p7t("allow_tool_search")===!0&&VXl()&&mJi()&&(Zg()==="hosted_worker"?!Fh()&&vW():Zg()==="none"&&!s.CLAUDE_CODE_REMOTE)}catch(e){return t(`isToolSearchAllowedUnderCompliance: ${e}`,{level:"error"}),!1}}function j0s(){let e=ITn(),o=kk()||(Itr()||e&&!b2o())&&FDo();if(o)Wxa();return o}function PLr(){return j0s()?!hJi():s.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS&&!NDo()}var T='ToolSearch with query "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp"'.replace(/"$/,',mcp__claude-in-chrome__browser_batch"');function p(e){return e.replace('ToolSearch with query "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp"',T)}var _="Add task-specific tools to the same call when the task obviously needs them: read_console_messages / read_network_requests for debugging, form_input for forms, gif_creator for recordings, javascript_tool for page scripting.",m=`# Claude in Chrome browser automation

You have access to browser automation tools (mcp__claude-in-chrome__*) for interacting with web pages in Chrome. Follow these guidelines for effective browser automation.`,S=`## Loading deferred tools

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

IMPORTANT: At the start of each browser automation session, call mcp__claude-in-chrome__tabs_context_mcp first to get information about the user's current browser tabs. Use this context to understand what the user might want to work with before creating new tabs.

Never reuse tab IDs from a previous/other session. Follow these guidelines:
1. Only reuse an existing tab if the user explicitly asks to work with it
2. Otherwise, create a new tab with mcp__claude-in-chrome__tabs_create_mcp
3. If a tool returns an error indicating the tab doesn't exist or is invalid, call tabs_context_mcp to get fresh tab IDs
4. When a tab is closed by the user or a navigation error occurs, call tabs_context_mcp to see what tabs are available`,y=`${m}

${S}

${h}`,O=`${m}

${h}`,WBl=`**IMPORTANT: If the Chrome browser tools are deferred (must be loaded via ToolSearch before use), load them with ToolSearch before calling them, and batch every tool you expect to need into ONE ToolSearch call (the select query accepts a comma-separated list). Do NOT load tools one at a time; each separate ToolSearch call wastes a full round-trip.**

Start a browser task whose tools are not yet loaded with a single call loading the core set:

ToolSearch with query "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp"

${_} Only issue a second ToolSearch if the task later needs a tool you did not anticipate.`;function s5t(e){return e?y:O}function W0s(e,o){let r=/^claude-([a-z]+)-(\d+(?:-\d+)*)$/.exec(e),n=r?.[1],a=r?.[2];if(!n||!a)return!1;let l=o.find(([i])=>i===n)?.[1];if(!l)return!1;let u=a.split("-").map(Number);for(let i=0;i<Math.max(u.length,l.length);i++){let f=(u[i]??0)-(l[i]??0);if(f!==0)return f>0}return!0}function gJi(e){if(!e.startsWith("auto:"))return null;let o=e.slice(5),r=ug(o);if(isNaN(r))return t(`Invalid ENABLE_TOOL_SEARCH value "${e}": expected auto:N where N is a number.`),null;return Math.max(0,Math.min(100,r))}function C(e){if(!e)return!1;return e==="auto"||e.startsWith("auto:")}function Vie(){if(PLr())return"standard";if(NDo())return"tst";let e=process.env.ENABLE_TOOL_SEARCH,o=e?gJi(e):null;if(o===0)return"tst";if(o===100)return"standard";if(C(e))return"tst-auto";if(De(e))return"tst";if(pi(e))return"standard";return"tst"}var A=["claude-3-opus","claude-3-sonnet","claude-3-haiku","claude-3-5-sonnet","claude-3-5-haiku","claude-3-7-sonnet"],R=[["opus",[4,5]],["sonnet",[4,5]],["haiku",[4,5]]];function YUe(e){if(be()!=="vertex")return!1;let o=br(e).replace(/[@-]\d{8}$/,"");if(/^claude-3(-|$)/.test(o))return!0;return/^claude-(opus|sonnet|haiku)-\d/.test(o)&&!W0s(o,R)}function x(){try{let e=w("tengu_tool_search_unsupported_models",null);if(Array.isArray(e))return e}catch{}return A}var c=[];function L(e){if(!E(e))return e;let o=kf(),r=o!==void 0?o:k1();if(typeof r==="string"){let n=r.toLowerCase();for(let a of Object.keys(e))if(a!=="*"&&a.length>0&&n.includes(a.toLowerCase()))return e[a]}return e["*"]}function fL(){let e=new Set;try{let o=L(w("tengu_non_deferrable_builtins",null));if(Array.isArray(o)){for(let r of o)if(typeof r==="string")e.add(r)}}catch{}try{let o=M8t("non_deferrable_builtins");if(Array.isArray(o)){for(let r of o)if(typeof r==="string")e.add(r)}}catch{}if(e.size===0)return c;return[...e]}function GBl(){return zt("tengu_shiny_stardust",!1)}var g=new Map,_Ji=400;function OLr(){let e=zt("tengu_snug_nautilus",null);if(typeof e!=="object"||e===null||!("whenToUse"in e)||e.whenToUse!==!0)return{whenToUse:!1,defer:c,sentences:g};return{whenToUse:!0,defer:"defer"in e&&Array.isArray(e.defer)?e.defer.filter((o)=>typeof o==="string"):c,sentences:"sentences"in e&&typeof e.sentences==="object"&&e.sentences!==null?new Map(Object.entries(e.sentences).flatMap(([o,r])=>{let n=KHt(r);return n!==null&&n.length<=_Ji?[[o,n]]:[]})):g}}var v="tengu_drifting_heron";function zBl(){return zt(v,!0)!==!1}function KBl(e){return Ve()&&e(kf())}var N="tengu_fancy_milner";function G0s(){return wu()&&zt(N,!0)!==!1}function i5t(e){let o=e.toLowerCase(),r=x();for(let n of r)if(o.includes(n.toLowerCase()))return!1;return!0}function mTe(e){if(i5t(e))return!0;let o=w("tengu_swift_pelican",null);return be()==="firstParty"&&Array.isArray(o)&&Kwe(e,o)}function net(e){let o=p(e);return o!==e&&zt("tengu_tranquil_starlight",!1)?o:e}function Zy(){let e=Vie();if(e==="standard"){if(rl().claim("tool_search_optimistic_decision"))t(`[ToolSearch:optimistic] mode=${e}, ENABLE_TOOL_SEARCH=${s.ENABLE_TOOL_SEARCH}, result=false`);return!1}if(rl().claim("tool_search_optimistic_decision"))t(`[ToolSearch:optimistic] mode=${e}, ENABLE_TOOL_SEARCH=${s.ENABLE_TOOL_SEARCH}, result=true`);return!0}function z0s(){return w("tengu_surface_failed_mcp_servers",!0)}function SOt(){let e=s.CLAUDE_CODE_SORTED_OTTER;if(e!==void 0)return e;return w("tengu_sorted_otter",!1)}function VBl(){let{value:e,source:o}=On("tengu_precious_koala","off"),r=typeof e==="string"?e.trim().toLowerCase():e,n=jm();return{inForce:r==="everywhere"||r==="hosted"&&n,flagSource:o,coworkSurface:n}}function qBl(){return w("tengu_modular_marble",!1)===!0}function YBl(){return wf()&&w("tengu_sunny_perlis",!1)===!0}
export{NDo,mJi,hJi,j0s,PLr,WBl,s5t,W0s,gJi,Vie,YUe,fL,GBl,_Ji,OLr,zBl,KBl,G0s,i5t,mTe,net,Zy,z0s,SOt,VBl,qBl,YBl};
