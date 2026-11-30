// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{WTa}from"./chunk-kpsx6rkm.js";import{Pd}from"./chunk-4asn8gs6.js";function Aoi(e){if(e)Pd.terminalFocusGainedAt=Date.now();if(!e&&Pd.terminalFocus==="blurred")return;Pd.terminalFocus=e?"focused":"blurred",WTa(e),Pd.terminalFocusChanged.emit()}function ohe(){return Pd.terminalFocus!=="blurred"}function exe(){return Pd.terminalFocus}function EXr(){return Pd.terminalFocusGainedAt}function kHe(e){return Pd.terminalFocusChanged.subscribe(e)}
export{Aoi,ohe,exe,EXr,kHe};
