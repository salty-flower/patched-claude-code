// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$b}from"./chunk-fq96j556.js";import{n7d,Cc}from"./chunk-dt4e5qya.js";function lBr(t,r){Cc("user_prompt",{prompt_length:String(r?.length??0),...n7d(r,t.origin),...t.attributes})}function Ben(t,r){let e=$b();if(r===void 0){lBr(t,t.text);return}r({text:t.text,attributes:{...e&&{"prompt.id":e},...t.attributes},origin:t.origin})}function tCt(t,r){if(!t.subcommands)return;let e=r.trimStart(),o=e.search(/\s/),n=o===-1?e:e.slice(0,o),i=n?t.subcommands[n.toLowerCase()]:void 0;if(i===void 0)return;let m=o===-1?"":e.slice(o+1).trim();if(t.subcommandsBareOnly&&m!=="")return;return{targetName:i,consumedToken:n,remainingArgs:m}}
export{tCt,lBr,Ben};
