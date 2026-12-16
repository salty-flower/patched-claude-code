// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
class o{wait=null;beginLockHold=null}var i=new o;class r{ownDeadlineMs=void 0;untilDeadline=null;exitBeganAtMs=null}var t=new r;function c8(e=!0,n){t.ownDeadlineMs=n,t.untilDeadline=e&&t.untilDeadline!==!1}function ydl(){return t.ownDeadlineMs}function tCs(){return t.untilDeadline===!0}function wyn(e=!1){let n=tCs();if(n||e)t.exitBeganAtMs??=Date.now();return n}function CLi(){let{exitBeganAtMs:e}=t;return e===null?0:Date.now()-e}function Sdl(e,n){let u=i.wait;return i.wait=e,i.beginLockHold??=n??null,u}function wdl(){return i.beginLockHold?.()??(()=>{})}async function Lst(e){try{await i.wait?.(e)}catch{}}
export{c8,ydl,tCs,wyn,CLi,Sdl,wdl,Lst};
