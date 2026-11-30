// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f0e}from"./chunk-kpsx6rkm.js";import{I4s,Jje}from"./chunk-46gfqyds.js";import{hgt}from"./chunk-6bm6jz2w.js";import{ifn}from"./chunk-y6wm4n4j.js";function hsi(e){if(!e?.length)return;let o=Object.create(null);for(let r of e){if(!r?.org_max_permission||r.org_max_permission==="allow")continue;let s=Jje().safeParse(r.org_max_permission);o[r.name]=s.success?s.data:"blocked"}return Object.keys(o).length>0?o:void 0}function $nn(e,o){let r=f0e({readFrom:o??e.readFrom}),s=r===void 0?{scope:"dynamic"}:{scope:"project",readFrom:r},n;if(e.type==="http"||e.type==="sse"){let{tools:t,...c}=e,a=I4s(c),i=hsi(t);n={...a,...i&&{toolPermissions:i},...s}}else n={...e,...s};if(p(e))delete n.displayName;return ifn(e,hgt(e,n))}function gWa(e,o){let r=$nn(e,o);if(!p(e))return r;let{scope:s,displayName:n}=e,t=r;if(t.scope=s,typeof n==="string")t.displayName=n;return t}function p(e){let o="scope"in e?e.scope:void 0;return o!==void 0&&o!=="dynamic"&&o!=="claudeai"}
export{hsi,$nn,gWa};
