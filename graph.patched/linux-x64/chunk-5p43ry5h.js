// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Tn}from"./chunk-vp18zr8r.js";import{je}from"./chunk-e54b0xqx.js";import{Re}from"./chunk-zc52keft.js";class t{current;turnEnded=je()}var zeo=new Re(()=>new t);function jMe(e,n){let o=zeo.of(e);if(o.current?.sessionId!==e.id)o.current={sessionId:e.id,isNew:!fna(n),isSettled:!1,number:void 0,turnsStarted:0,hasSecondPrompt:!1,edited:!1,taskNote:void 0,sixthNote:void 0};return o.current}function fna(e){return e.some((n)=>n.type==="assistant"||Tn(n))}function a4l(e,n){return zeo.of(e).turnEnded.subscribe(n)}
export{zeo,jMe,fna,a4l};
