// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{C,B,Me}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";var SXi="x-ccr-session-writers",E2l=f(()=>Me({writers:B(["owner_account_only","not_owner_only"]),statedAtMs:C()}));function C2l(e){if(e===null||e.includes(","))return;let n=new Map;for(let o of e.split(";")){let r=o.trim(),t=r.indexOf("="),s=t===-1?"":r.slice(0,t);if(s==="")continue;if(n.has(s))return;n.set(s,r.slice(t+1))}if(n.get("v")!=="1")return;switch(n.get("owner_account_only")){case"true":return"owner_account_only";case"false":return"not_owner_only";default:return}}function gUe(e){return e==="owner_account_only"}function vjs({frameCreatedAt:e,sessionWriters:n,maxFrameAgeMs:o,maxStatementAgeMs:r,now:t}){if(e===void 0)return"no_frame_stamp";if(t-e>o)return"stale_frame";if(n===void 0)return"session_writers_unknown";if(!gUe(n.writers))return"session_not_owner_only";if(r===void 0)return;let s=t-n.statedAtMs;return s>=0&&s<=r?void 0:"session_writers_stale"}
export{SXi,E2l,C2l,gUe,vjs};
