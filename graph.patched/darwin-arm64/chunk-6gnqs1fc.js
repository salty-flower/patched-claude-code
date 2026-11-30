// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Yrt,mde,Hxn}from"./chunk-f3zd3dk2.js";import{pl}from"./chunk-rtrpjy8e.js";import{Ct}from"./chunk-0dhtd7pr.js";var s=/\s|\P{ASCII}/u,i=/^(?:[.~{\\]|\/[^\s/]*\/|\w+:\S)/,p=/(?:^|[\s,])(?![A-Z\s,]|mcp__|$)/;function OUt(e=process.argv.slice(2)){if(Hxn(e)!==-1)return;for(let t=0;t<e.length;t++){let o=e[t],r=mde(e,t),n=e[r]?.trim();if(Yrt.has(o)&&r>t+1&&n!==void 0&&s.test(n)&&!i.test(n)&&p.test(n.replace(/\(.*\)/s,"")))return{problem:`"${Ct(pl(n),40)}" was read as a value of ${o}, not as a prompt`,fix:`put a prompt before ${o} or after --`};t=r}return}
export{OUt};
