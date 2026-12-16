// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{t}from"./chunk-nr4akrds.js";import{YTo}from"./chunk-zcwbv349.js";import{Es}from"./chunk-a2gxdmkt.js";import{SLd}from"./chunk-kmv5s1pf.js";import{oB}from"./chunk-9zh9mxem.js";import{VT}from"./chunk-am1trgzk.js";function o(){return VT()._drainMainRunLoop(),oB().getFrontmostAppInfo()?.bundleId}function hma(){let n=Es();if(n.terminalAtTurnStart=void 0,!SLd())return;let r=YTo();if(r===null)return;try{let e=o()===r?oB().cuPidOfApp():null;if(e!==null)n.terminalAtTurnStart={bundleId:r,pid:e}}catch(e){t(`[Computer Use MCP] could not tell which app is in front, so the terminal will not be brought back at the end of this turn: ${d(e)}`)}}function UPc(n){try{let r=o();return r!==void 0&&n.includes(r)}catch(r){return t(`[Computer Use MCP] could not tell which app is in front, so the terminal stays where it is: ${d(r)}`),!1}}async function BPc(n){await VT().apps.open(n.bundleId,!0,void 0,void 0,n.pid)}
export{hma,UPc,BPc};
