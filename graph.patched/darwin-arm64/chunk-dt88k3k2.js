// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_}from"./chunk-nr4akrds.js";import{sF}from"./chunk-5zassbkv.js";import{it}from"./chunk-qyjf3j8y.js";var pZn="live_only",EJe=57344,lYi="The reply is too large to be sent without storing it";function Hdt(e,o){return{...sF(e,o),[pZn]:!0}}function OMr(e){return e.liveReply===void 0||e.liveReply===!1}function K1o(e){return e.type==="control_response"&&e[pZn]===!0}function sWl(e){if(!(pZn in e))return e;let{[pZn]:o,...r}=e;return r}function iWl(e,o){if(!K1o(e)||Buffer.byteLength(_(e))<=o)return e;return{type:"control_response",[pZn]:!0,...typeof e.uuid==="string"&&{uuid:e.uuid},response:{subtype:"error",request_id:it(e.response,"request_id"),error:lYi,error_code:"reply_too_large"}}}
export{pZn,EJe,lYi,Hdt,OMr,K1o,sWl,iWl};
