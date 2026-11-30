// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Be}from"./chunk-qapb48jn.js";import{$n}from"./chunk-78gy94ph.js";import{Fe}from"./chunk-qr777a8f.js";class t{current;turnEnded=Be()}var mLn=new Fe(()=>new t);function jbe(e,n){let o=mLn.of(e);if(o.current?.sessionId!==e.id)o.current={sessionId:e.id,isNew:!Xci(n),isSettled:!1,number:void 0,turnsStarted:0,hasSecondPrompt:!1,edited:!1,taskNote:void 0,sixthNote:void 0};return o.current}function Xci(e){return e.some((n)=>n.type==="assistant"||$n(n))}function Pqa(e,n){return mLn.of(e).turnEnded.subscribe(n)}
export{mLn,jbe,Xci,Pqa};
