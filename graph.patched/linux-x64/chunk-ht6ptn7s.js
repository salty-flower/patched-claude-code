// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{kg}from"./chunk-a6s5w1mv.js";var Hh=Symbol("untrustedArray.unreadable"),BK="<unreadable list>";function eE(e){let n;try{if(!Array.isArray(e))return;n=e.length}catch{return Hh}if(typeof n!=="number"||!Number.isSafeInteger(n)||n<0||n>kg)return Hh;let u=[];for(let r=0;r<n;r++){let t;try{t=e[r]}catch{t=void 0}u.push(t)}return u}function wTe(e){let n=eE(e);return n===Hh?void 0:n}
export{Hh,BK,eE,wTe};
