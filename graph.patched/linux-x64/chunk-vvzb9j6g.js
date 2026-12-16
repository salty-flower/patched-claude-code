// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{UB,at}from"./chunk-8j8rfzrq.js";import{a}from"./chunk-dwtesng1.js";import{t}from"./chunk-6h7haswc.js";import{Lk}from"./chunk-26rkn3ts.js";function a3e(e){if(!UB(e))return!1;if(at(e))return!0;return/^[A-Za-z0-9][A-Za-z0-9_]*$/.test(e)&&Lk(e)!==void 0}function _us(e,o={}){return o.acceptCustomIds?UB(e):a3e(e)}function bqt(e,o,n={}){if(o)return{adoptedSessionId:null,effectiveFork:!0};if(e===void 0)return{adoptedSessionId:null,effectiveFork:!1};if(_us(e,n))return{adoptedSessionId:e,effectiveFork:!1};return t(`resume: transcript session id (${typeof e}) rejected by the adoption gate; continuing as a fork under the fresh session id`),a("session_resume","unadoptable_session_id"),{adoptedSessionId:null,effectiveFork:!0}}
export{a3e,_us,bqt};
