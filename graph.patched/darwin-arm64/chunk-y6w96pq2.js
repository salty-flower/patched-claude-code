// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ey}from"./chunk-gjwxd6ta.js";var a=120000,s=600000;function vQ(n=process.env){let e=n.BASH_DEFAULT_TIMEOUT_MS;if(e){let t=Ey(e);if(!isNaN(t)&&t>0)return t}return a}function Fhe(n=process.env){let e=n.BASH_MAX_TIMEOUT_MS;if(e){let t=Ey(e);if(!isNaN(t)&&t>0)return Math.max(t,vQ(n))}return Math.max(s,vQ(n))}var sOd=1800000,jfi=7200000;function iOd(n){return Math.min(Math.max(n,Fhe()),2147483647)}function aOd(n,e){return Math.max(n,vQ(e))}function _ln(n,e){return n!==void 0&&n>0?e:void 0}var _=2000,Gfi=180000;function Lho({requestedTimeoutMs:n,isMainAgent:e,canAutoBackground:t,subagentCapMs:o=0,env:u=process.env}){if(!t)return n;let r=e?Ey(u.CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS):o;if(isNaN(r)||r<=0)return n;return Math.min(n,Math.max(r,_))}
export{vQ,Fhe,sOd,jfi,iOd,aOd,_ln,Gfi,Lho};
