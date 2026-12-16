// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{nh,WS}from"./chunk-jrabtc4a.js";import{l}from"./chunk-xct2rwx3.js";import{ul,BV,uX}from"./chunk-v1kyay09.js";import{z0e}from"./chunk-pa132mht.js";function tNo(e){return nh((d,i,o)=>{if(!o)return;s(o,e),l("tengu_refusal_fallback_latch_reset",{source:p(i),restored_to_explicit_override:o.restoredToExplicitOverride,model_scope:p(z0e(o.fallbackModel))})})}function P0l(e){return nh((d,i,o)=>{if(o)e()})}function s(e,d){let i,o;if(d((t)=>{let r=e.overrideValue??e.forSessionValue??e.appStateModel,a=ul()?BV(r,t.fastMode):!!t.fastMode;return i=t.fastMode,o=a,t.mainLoopModel===e.appStateModel&&t.mainLoopModelForSession===e.forSessionValue&&a===!!t.fastMode?t:{...t,mainLoopModel:e.appStateModel,mainLoopModelForSession:e.forSessionValue,fastMode:a}}),o!==void 0)uX(i,o);WS(e.overrideValue)}
export{tNo,P0l};
