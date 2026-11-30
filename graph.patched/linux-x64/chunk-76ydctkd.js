// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ot}from"./chunk-kpsx6rkm.js";import{s}from"./chunk-xc5r471z.js";import{Ox}from"./chunk-3h03n3jx.js";import{F2r}from"./chunk-wkjwe08f.js";import{smt}from"./chunk-9xengmvc.js";import{Rqt}from"./chunk-v8v7m6j6.js";import{uPa}from"./chunk-8fs5rq8w.js";function kut(e){let o={CLAUDECODE:"1",CLAUDE_CODE_SESSION_ID:e.sessionId,CLAUDE_CODE_CHILD_SESSION:"1",CLAUDE_CODE_SESSION_ATTENDED:Ox()?"1":"0",CLAUDE_PID:String(process.pid),...!e.isDisplayOnly&&smt(e.sessionId)};if(Ot().lastingConnectorDownloads()!==void 0)o.CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE="1";if(e.source==="agent")o.AI_AGENT=uPa("agent");if(e.effortLevel!==void 0)o.CLAUDE_EFFORT=e.effortLevel;if(F2r()){let n=Rqt();if(n!==void 0)o.TRACEPARENT=n}return o}function QEe(e){return{sessionId:e.session_id,effortLevel:e.effort?.level,source:"harness"}}function $G(){return Boolean(s.CLAUDE_CODE_CHILD_SESSION||s.CLAUDECODE)}
export{kut,QEe,$G};
