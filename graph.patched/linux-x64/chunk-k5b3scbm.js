// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{GKe}from"./chunk-jrabtc4a.js";import{XDt}from"./chunk-v1kyay09.js";import{hFi,R7e}from"./chunk-e87mrgwm.js";import{X0n}from"./chunk-8998d0t1.js";function S7i(e){if(!e?.length)return;let o=Object.create(null);for(let r of e){if(!r?.org_max_permission||r.org_max_permission==="allow")continue;let s=R7e().safeParse(r.org_max_permission);o[r.name]=s.success?s.data:"blocked"}return Object.keys(o).length>0?o:void 0}function eCn(e,o){let r=GKe({readFrom:o??e.readFrom}),s=r===void 0?{scope:"dynamic"}:{scope:"project",readFrom:r},n;if(e.type==="http"||e.type==="sse"){let{tools:t,...c}=e,a=hFi(c),i=S7i(t);n={...a,...i&&{toolPermissions:i},...s}}else n={...e,...s};if(p(e))delete n.displayName;return X0n(e,XDt(e,n))}function uWl(e,o){let r=eCn(e,o);if(!p(e))return r;let{scope:s,displayName:n}=e,t=r;if(t.scope=s,typeof n==="string")t.displayName=n;return t}function p(e){let o="scope"in e?e.scope:void 0;return o!==void 0&&o!=="dynamic"&&o!=="claudeai"}
export{S7i,eCn,uWl};
