// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{kze,_rt}from"./chunk-bne5pjcb.js";import{eS}from"./chunk-1amggpwc.js";import{b}from"./chunk-rrfbwyvc.js";var VGi=[kze,_rt],r=new Map([["control",new Set(["list","attach","detach","screenshot","inspect","tap","swipe","touch_path","button"])],["build",new Set(["build_status"])]]),s=new Map([["control",new Set(["list","screenshot","inspect"])],["build",new Set(["build_status"])]]);function PPl(n,e,t){let o=t?r:s;return b(e)&&typeof e.action==="string"&&o.get(n)?.has(e.action)===!0}function qGi(n,e){if(!b(e))return;if(e.action==="open_url")return"open_link";return n===kze&&e.action==="launch"&&typeof e.bundle_id==="string"&&e.bundle_id.trim().toLowerCase().startsWith("com.apple.")?"launch_apple_app":void 0}function OPl(n,e){return n===kze&&b(e)&&e.action==="launch"&&!(typeof e.bundle_id==="string"&&e.bundle_id.trim()!=="")}var a=VGi.map((n)=>eS(n).replaceAll("_",""));function IPl(n){let e=eS(n).replaceAll("_","");return a.some((t)=>e.startsWith(t))}
export{VGi,PPl,qGi,OPl,IPl};
