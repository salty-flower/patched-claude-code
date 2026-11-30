// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Tg}from"./chunk-57v627ze.js";var Uh=Symbol("untrustedArray.unreadable"),Y6="<unreadable list>";function tE(e){let n;try{if(!Array.isArray(e))return;n=e.length}catch{return Uh}if(typeof n!=="number"||!Number.isSafeInteger(n)||n<0||n>Tg)return Uh;let u=[];for(let r=0;r<n;r++){let t;try{t=e[r]}catch{t=void 0}u.push(t)}return u}function HTe(e){let n=tE(e);return n===Uh?void 0:n}
export{Uh,Y6,tE,HTe};
