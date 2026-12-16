// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$rl}from"./chunk-zcwbv349.js";import{Yt,dc}from"./chunk-h9ph5vmq.js";import{pn,eSn}from"./chunk-whq6dad7.js";import{trt}from"./chunk-nzk5x8eh.js";function QTr(e){return e==="projectSettings"||trt().gateLocal}function EDs(e){if(e==="userSettings"||e==="projectSettings"&&eSn())return"every_project";return QTr(e)?"shared_with_project":void 0}function WRc(){let e={};for(let t of dc){if(!Yt(t)||pn(t)===void 0||t==="localSettings"&&!$rl())continue;let i=EDs(t);if(i!==void 0)e[t]=[i]}return Object.keys(e).length>0?e:void 0}
export{QTr,EDs,WRc};
