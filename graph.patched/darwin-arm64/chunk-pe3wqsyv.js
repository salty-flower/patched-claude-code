// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Pt}from"./chunk-bhankhfx.js";import{s}from"./chunk-e49737k9.js";import{Dx}from"./chunk-d3eg5azc.js";import{M6o}from"./chunk-mv82w4aa.js";import{vmt}from"./chunk-3spk3m83.js";import{nqt}from"./chunk-zjmra8kh.js";import{oIa}from"./chunk-3pc03scx.js";function But(e){let o={CLAUDECODE:"1",CLAUDE_CODE_SESSION_ID:e.sessionId,CLAUDE_CODE_CHILD_SESSION:"1",CLAUDE_CODE_SESSION_ATTENDED:Dx()?"1":"0",CLAUDE_PID:String(process.pid),...!e.isDisplayOnly&&vmt(e.sessionId)};if(Pt().lastingConnectorDownloads()!==void 0)o.CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE="1";if(e.source==="agent")o.AI_AGENT=oIa("agent");if(e.effortLevel!==void 0)o.CLAUDE_EFFORT=e.effortLevel;if(M6o()){let n=nqt();if(n!==void 0)o.TRACEPARENT=n}return o}function fve(e){return{sessionId:e.session_id,effortLevel:e.effort?.level,source:"harness"}}function K2(){return Boolean(s.CLAUDE_CODE_CHILD_SESSION||s.CLAUDECODE)}
export{But,fve,K2};
