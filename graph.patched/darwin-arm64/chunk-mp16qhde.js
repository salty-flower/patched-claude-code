// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{REe}from"./chunk-whq6dad7.js";import{ST,u_n}from"./chunk-zcwbv349.js";import{x3e}from"./chunk-tttpmyrz.js";import{mgn}from"./chunk-ff2rzxq8.js";import{K}from"./chunk-81dhvhjc.js";var i="tengu_peppy_quail";function ILr(e){return e?.valid===!1&&e.reason==="org_pin_mismatch"&&K(mgn,{safe:!0})}function r(){return REe()&&!u_n()&&K(mgn,{safe:!0})&&K(i,{safe:!0})}async function eZn(e){if(!r())return!1;return x3e(),ILr(await ST(e))}function q8i(e){if(!r())return;return{...Promise.withResolvers(),refusesAheadOfWorktree:()=>eZn(e)}}
export{ILr,eZn,q8i};
