// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Be}from"./chunk-h5r42mbr.js";import{$n}from"./chunk-zcryxhfm.js";import{Fe}from"./chunk-515c3dzf.js";class t{current;turnEnded=Be()}var UDn=new Fe(()=>new t);function nke(e,n){let o=UDn.of(e);if(o.current?.sessionId!==e.id)o.current={sessionId:e.id,isNew:!ifi(n),isSettled:!1,number:void 0,turnsStarted:0,hasSecondPrompt:!1,edited:!1,taskNote:void 0,sixthNote:void 0};return o.current}function ifi(e){return e.some((n)=>n.type==="assistant"||$n(n))}function p4a(e,n){return UDn.of(e).turnEnded.subscribe(n)}
export{UDn,nke,ifi,p4a};
