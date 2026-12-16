// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{J2e,Dot}from"./chunk-v2dxgmc0.js";import{nS}from"./chunk-yrmeb24j.js";import{b}from"./chunk-qyjf3j8y.js";var Kzi=[J2e,Dot],r=new Map([["control",new Set(["list","attach","detach","screenshot","inspect","tap","swipe","touch_path","button"])],["build",new Set(["build_status"])]]),s=new Map([["control",new Set(["list","screenshot","inspect"])],["build",new Set(["build_status"])]]);function TLl(n,e,t){let o=t?r:s;return b(e)&&typeof e.action==="string"&&o.get(n)?.has(e.action)===!0}function qzi(n,e){if(!b(e))return;if(e.action==="open_url")return"open_link";return n===J2e&&e.action==="launch"&&typeof e.bundle_id==="string"&&e.bundle_id.trim().toLowerCase().startsWith("com.apple.")?"launch_apple_app":void 0}function vLl(n,e){return n===J2e&&b(e)&&e.action==="launch"&&!(typeof e.bundle_id==="string"&&e.bundle_id.trim()!=="")}var a=Kzi.map((n)=>nS(n).replaceAll("_",""));function RLl(n){let e=nS(n).replaceAll("_","");return a.some((t)=>e.startsWith(t))}
export{Kzi,TLl,qzi,vLl,RLl};
