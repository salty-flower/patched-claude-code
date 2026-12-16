// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pt}from"./chunk-j9mjsar2.js";import{Ee}from"./chunk-n4mqz0z6.js";import{hH}from"./chunk-crkfqaak.js";import{On}from"./chunk-ydtc05rq.js";import{dnd}from"./chunk-0tzshraj.js";import{A3d}from"./chunk-bg7p8snn.js";function aut(e){return EQe(e)===void 0}function EQe({forFolderLink:e=!1}={}){if(pt()||Ee()!=="firstParty")return"egress";return On("allow_remote_sessions")&&(!hH()||A3d()||e&&dnd()==="on")?void 0:"policy_org"}
export{aut,EQe};
