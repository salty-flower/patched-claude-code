// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_}from"./chunk-6h7haswc.js";import{tF}from"./chunk-5f4z3j7j.js";import{it}from"./chunk-rrfbwyvc.js";var LQn="live_only",uJe=57344,T8i="The reply is too large to be sent without storing it";function hdt(e,o){return{...tF(e,o),[LQn]:!0}}function ODr(e){return e.liveReply===void 0||e.liveReply===!1}function QFo(e){return e.type==="control_response"&&e[LQn]===!0}function $Ul(e){if(!(LQn in e))return e;let{[LQn]:o,...r}=e;return r}function UUl(e,o){if(!QFo(e)||Buffer.byteLength(_(e))<=o)return e;return{type:"control_response",[LQn]:!0,...typeof e.uuid==="string"&&{uuid:e.uuid},response:{subtype:"error",request_id:it(e.response,"request_id"),error:T8i,error_code:"reply_too_large"}}}
export{LQn,uJe,T8i,hdt,ODr,QFo,$Ul,UUl};
