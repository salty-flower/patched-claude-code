// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Jkl}from"./chunk-jrabtc4a.js";import{es}from"./chunk-v1kyay09.js";function D9i(e){if(e)es.terminalFocusGainedAt=Date.now();if(!e&&es.terminalFocus==="blurred")return;es.terminalFocus=e?"focused":"blurred",Jkl(e),es.terminalFocusChanged.emit()}function LMe(){return es.terminalFocus!=="blurred"}function eqe(){return es.terminalFocus}function _Lr(){return es.terminalFocusGainedAt}function HEt(e){return es.terminalFocusChanged.subscribe(e)}
export{D9i,LMe,eqe,_Lr,HEt};
