// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-xw6rnqhx.js";import{rh,VS}from"./chunk-fq96j556.js";import{l}from"./chunk-8b9dd5cn.js";import{fl,YV,_X}from"./chunk-zcwbv349.js";import{r0e}from"./chunk-r9zbbyn5.js";function RNo(e){return rh((d,i,o)=>{if(!o)return;s(o,e),l("tengu_refusal_fallback_latch_reset",{source:p(i),restored_to_explicit_override:o.restoredToExplicitOverride,model_scope:p(r0e(o.fallbackModel))})})}function MNl(e){return rh((d,i,o)=>{if(o)e()})}function s(e,d){let i,o;if(d((t)=>{let r=e.overrideValue??e.forSessionValue??e.appStateModel,a=fl()?YV(r,t.fastMode):!!t.fastMode;return i=t.fastMode,o=a,t.mainLoopModel===e.appStateModel&&t.mainLoopModelForSession===e.forSessionValue&&a===!!t.fastMode?t:{...t,mainLoopModel:e.appStateModel,mainLoopModelForSession:e.forSessionValue,fastMode:a}}),o!==void 0)_X(i,o);VS(e.overrideValue)}
export{RNo,MNl};
