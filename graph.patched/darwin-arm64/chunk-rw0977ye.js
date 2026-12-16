// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ACl}from"./chunk-fq96j556.js";import{es}from"./chunk-zcwbv349.js";function mma(e){if(e)es.terminalFocusGainedAt=Date.now();if(!e&&es.terminalFocus==="blurred")return;es.terminalFocus=e?"focused":"blurred",ACl(e),es.terminalFocusChanged.emit()}function yLe(){return es.terminalFocus!=="blurred"}function jTe(){return es.terminalFocus}function S6r(){return es.terminalFocusGainedAt}function JCt(e){return es.terminalFocusChanged.subscribe(e)}
export{mma,yLe,jTe,S6r,JCt};
