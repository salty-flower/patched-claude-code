// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{jU,at}from"./chunk-23k6rn55.js";import{a}from"./chunk-g34f0fj3.js";import{t}from"./chunk-nr4akrds.js";import{Fk}from"./chunk-radq7xmg.js";function S9e(e){if(!jU(e))return!1;if(at(e))return!0;return/^[A-Za-z0-9][A-Za-z0-9_]*$/.test(e)&&Fk(e)!==void 0}function ips(e,o={}){return o.acceptCustomIds?jU(e):S9e(e)}function Z3t(e,o,n={}){if(o)return{adoptedSessionId:null,effectiveFork:!0};if(e===void 0)return{adoptedSessionId:null,effectiveFork:!1};if(ips(e,n))return{adoptedSessionId:e,effectiveFork:!1};return t(`resume: transcript session id (${typeof e}) rejected by the adoption gate; continuing as a fork under the fresh session id`),a("session_resume","unadoptable_session_id"),{adoptedSessionId:null,effectiveFork:!0}}
export{S9e,ips,Z3t};
