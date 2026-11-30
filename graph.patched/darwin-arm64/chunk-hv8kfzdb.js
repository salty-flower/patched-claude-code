// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{DAa}from"./chunk-bhankhfx.js";import{Pd}from"./chunk-73z5maa1.js";function kbi(e){if(e)Pd.terminalFocusGainedAt=Date.now();if(!e&&Pd.terminalFocus==="blurred")return;Pd.terminalFocus=e?"focused":"blurred",DAa(e),Pd.terminalFocusChanged.emit()}function Khe(){return Pd.terminalFocus!=="blurred"}function cce(){return Pd.terminalFocus}function qar(){return Pd.terminalFocusGainedAt}function wNe(e){return Pd.terminalFocusChanged.subscribe(e)}
export{kbi,Khe,cce,qar,wNe};
