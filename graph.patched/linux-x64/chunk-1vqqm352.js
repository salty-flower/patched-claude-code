// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{by}from"./chunk-a47n0g33.js";var a=120000,s=600000;function wQ(n=process.env){let e=n.BASH_DEFAULT_TIMEOUT_MS;if(e){let t=by(e);if(!isNaN(t)&&t>0)return t}return a}function Che(n=process.env){let e=n.BASH_MAX_TIMEOUT_MS;if(e){let t=by(e);if(!isNaN(t)&&t>0)return Math.max(t,wQ(n))}return Math.max(s,wQ(n))}var lRd=1800000,Wci=7200000;function dRd(n){return Math.min(Math.max(n,Che()),2147483647)}function cRd(n,e){return Math.max(n,wQ(e))}function Ian(n,e){return n!==void 0&&n>0?e:void 0}var _=2000,Gci=180000;function Rmo({requestedTimeoutMs:n,isMainAgent:e,canAutoBackground:t,subagentCapMs:o=0,env:u=process.env}){if(!t)return n;let r=e?by(u.CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS):o;if(isNaN(r)||r<=0)return n;return Math.min(n,Math.max(r,_))}
export{wQ,Che,lRd,Wci,dRd,cRd,Ian,Gci,Rmo};
