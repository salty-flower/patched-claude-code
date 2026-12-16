// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
class o{wait=null;beginLockHold=null}var i=new o;class r{ownDeadlineMs=void 0;untilDeadline=null;exitBeganAtMs=null}var t=new r;function e8(e=!0,n){t.ownDeadlineMs=n,t.untilDeadline=e&&t.untilDeadline!==!1}function Dil(){return t.ownDeadlineMs}function wEs(){return t.untilDeadline===!0}function F_n(e=!1){let n=wEs();if(n||e)t.exitBeganAtMs??=Date.now();return n}function AIi(){let{exitBeganAtMs:e}=t;return e===null?0:Date.now()-e}function Lil(e,n){let u=i.wait;return i.wait=e,i.beginLockHold??=n??null,u}function Hil(){return i.beginLockHold?.()??(()=>{})}async function hst(e){try{await i.wait?.(e)}catch{}}
export{e8,Dil,wEs,F_n,AIi,Lil,Hil,hst};
