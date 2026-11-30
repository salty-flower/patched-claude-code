// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{CF,pt}from"./chunk-3zwng69k.js";import{a}from"./chunk-ggw9fgdz.js";import{t}from"./chunk-7f9wwz2z.js";import{uv}from"./chunk-5j155as6.js";function RUe(e){if(!CF(e))return!1;if(pt(e))return!0;return/^[A-Za-z0-9][A-Za-z0-9_]*$/.test(e)&&uv(e)!==void 0}function GPr(e,o={}){return o.acceptCustomIds?CF(e):RUe(e)}function OOt(e,o,n={}){if(o)return{adoptedSessionId:null,effectiveFork:!0};if(e===void 0)return{adoptedSessionId:null,effectiveFork:!1};if(GPr(e,n))return{adoptedSessionId:e,effectiveFork:!1};return t(`resume: transcript session id (${typeof e}) rejected by the adoption gate; continuing as a fork under the fresh session id`),a("session_resume","unadoptable_session_id"),{adoptedSessionId:null,effectiveFork:!0}}
export{RUe,GPr,OOt};
