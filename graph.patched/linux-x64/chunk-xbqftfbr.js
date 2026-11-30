// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{le}from"./chunk-eektcnv0.js";class i{wait=null;beginLockHold=null}var t=new i;class o{untilDeadline=null;exitBeganAtMs=null}var n=le(new o,(e)=>{e.untilDeadline=null,e.exitBeganAtMs=null});function vre(e=!0){n.untilDeadline=e&&n.untilDeadline!==!1}function dKs(){return n.untilDeadline===!0}function o7t(){let e=dKs();if(e)n.exitBeganAtMs??=Date.now();return e}function lma(){let{exitBeganAtMs:e}=n;return e===null?0:Date.now()-e}function dma(e,l){let r=t.wait;return t.wait=e,t.beginLockHold??=l??null,r}function cma(){return t.beginLockHold?.()??(()=>{})}async function $Lt(e){try{await t.wait?.(e)}catch{}}
export{vre,dKs,o7t,lma,dma,cma,$Lt};
