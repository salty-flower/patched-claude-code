// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Cn}from"./chunk-sb0wg4hp.js";import{We}from"./chunk-9wjmp5tb.js";import{Re}from"./chunk-3tyvygsn.js";class t{current;turnEnded=We()}var Oto=new Re(()=>new t);function ZPe(e,n){let o=Oto.of(e);if(o.current?.sessionId!==e.id)o.current={sessionId:e.id,isNew:!zoa(n),isSettled:!1,number:void 0,turnsStarted:0,hasSecondPrompt:!1,edited:!1,taskNote:void 0,sixthNote:void 0};return o.current}function zoa(e){return e.some((n)=>n.type==="assistant"||Cn(n))}function Sql(e,n){return Oto.of(e).turnEnded.subscribe(n)}
export{Oto,ZPe,zoa,Sql};
