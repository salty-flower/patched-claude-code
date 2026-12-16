// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{yE}from"./chunk-jrabtc4a.js";import{u5d,Tc}from"./chunk-20ranb1c.js";function xUr(t,r){Tc("user_prompt",{prompt_length:String(r?.length??0),...u5d(r,t.origin),...t.attributes})}function len(t,r){let e=yE();if(r===void 0){xUr(t,t.text);return}r({text:t.text,attributes:{...e&&{"prompt.id":e},...t.attributes},origin:t.origin})}function Mvt(t,r){if(!t.subcommands)return;let e=r.trimStart(),o=e.search(/\s/),n=o===-1?e:e.slice(0,o),i=n?t.subcommands[n.toLowerCase()]:void 0;if(i===void 0)return;let m=o===-1?"":e.slice(o+1).trim();if(t.subcommandsBareOnly&&m!=="")return;return{targetName:i,consumedToken:n,remainingArgs:m}}
export{Mvt,xUr,len};
