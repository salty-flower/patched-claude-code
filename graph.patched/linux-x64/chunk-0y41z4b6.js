// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ug}from"./chunk-8q1xh8ej.js";var a=120000,s=600000;function OJ(n=process.env){let e=n.BASH_DEFAULT_TIMEOUT_MS;if(e){let t=ug(e);if(!isNaN(t)&&t>0)return t}return a}function cue(n=process.env){let e=n.BASH_MAX_TIMEOUT_MS;if(e){let t=ug(e);if(!isNaN(t)&&t>0)return Math.max(t,OJ(n))}return Math.max(s,OJ(n))}var PEl=1800000,JTs=7200000;function OEl(n){return Math.min(Math.max(n,cue()),2147483647)}function IEl(n,e){return Math.max(n,OJ(e))}function pKt(n,e){return n!==void 0&&n>0?e:void 0}var i=2000;function kEo({requestedTimeoutMs:n,isMainAgent:e,canAutoBackground:t,subagentCapMs:o=0,env:u=process.env}){if(!t)return n;let r=e?ug(u.CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS):o;if(isNaN(r)||r<=0)return n;return Math.min(n,Math.max(r,i))}
export{OJ,cue,PEl,JTs,OEl,IEl,pKt,kEo};
