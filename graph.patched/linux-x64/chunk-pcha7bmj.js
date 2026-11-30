// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{EF,pt}from"./chunk-9khvbj98.js";import{l}from"./chunk-za45hsjw.js";import{t}from"./chunk-625sh1p3.js";import{cv}from"./chunk-zzxp7c3b.js";function gUe(e){if(!EF(e))return!1;if(pt(e))return!0;return/^[A-Za-z0-9][A-Za-z0-9_]*$/.test(e)&&cv(e)!==void 0}function NPo(e,o={}){return o.acceptCustomIds?EF(e):gUe(e)}function sPt(e,o,n={}){if(o)return{adoptedSessionId:null,effectiveFork:!0};if(e===void 0)return{adoptedSessionId:null,effectiveFork:!1};if(NPo(e,n))return{adoptedSessionId:e,effectiveFork:!1};return t(`resume: transcript session id (${typeof e}) rejected by the adoption gate; continuing as a fork under the fresh session id`),l("session_resume","unadoptable_session_id"),{adoptedSessionId:null,effectiveFork:!0}}
export{gUe,NPo,sPt};
