// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oVe}from"./chunk-fq96j556.js";import{bMt}from"./chunk-zcwbv349.js";import{f$i,UYe}from"./chunk-0tke9r7c.js";import{V0n}from"./chunk-0rgdp8ph.js";function vJi(e){if(!e?.length)return;let o=Object.create(null);for(let r of e){if(!r?.org_max_permission||r.org_max_permission==="allow")continue;let s=UYe().safeParse(r.org_max_permission);o[r.name]=s.success?s.data:"blocked"}return Object.keys(o).length>0?o:void 0}function Nvn(e,o){let r=oVe({readFrom:o??e.readFrom}),s=r===void 0?{scope:"dynamic"}:{scope:"project",readFrom:r},n;if(e.type==="http"||e.type==="sse"){let{tools:t,...c}=e,a=f$i(c),i=vJi(t);n={...a,...i&&{toolPermissions:i},...s}}else n={...e,...s};if(p(e))delete n.displayName;return V0n(e,bMt(e,n))}function y6l(e,o){let r=Nvn(e,o);if(!p(e))return r;let{scope:s,displayName:n}=e,t=r;if(t.scope=s,typeof n==="string")t.displayName=n;return t}function p(e){let o="scope"in e?e.scope:void 0;return o!==void 0&&o!=="dynamic"&&o!=="claudeai"}
export{vJi,Nvn,y6l};
