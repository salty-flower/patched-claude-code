// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{hg}from"./chunk-gsfsf27m.js";var a=120000,s=600000;function WJ(n=process.env){let e=n.BASH_DEFAULT_TIMEOUT_MS;if(e){let t=hg(e);if(!isNaN(t)&&t>0)return t}return a}function Tue(n=process.env){let e=n.BASH_MAX_TIMEOUT_MS;if(e){let t=hg(e);if(!isNaN(t)&&t>0)return Math.max(t,WJ(n))}return Math.max(s,WJ(n))}var MTl=1800000,hAs=7200000;function HTl(n){return Math.min(Math.max(n,Tue()),2147483647)}function DTl(n,e){return Math.max(n,WJ(e))}function B6t(n,e){return n!==void 0&&n>0?e:void 0}var i=2000;function xvr({requestedTimeoutMs:n,isMainAgent:e,canAutoBackground:t,subagentCapMs:o=0,env:u=process.env}){if(!t)return n;let r=e?hg(u.CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS):o;if(isNaN(r)||r<=0)return n;return Math.min(n,Math.max(r,i))}
export{WJ,Tue,MTl,hAs,HTl,DTl,B6t,xvr};
