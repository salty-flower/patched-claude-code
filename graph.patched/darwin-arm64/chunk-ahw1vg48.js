// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{rs}from"./chunk-6jak7ret.js";import{Fe}from"./chunk-515c3dzf.js";class r{working=rs({working:!1});userPrompt=rs({waitingFor:void 0})}var EWt=new Fe(()=>new r);function bin(o,e){EWt.of(o).working.setState((n)=>n.working===e?n:{working:e})}function vWt(o){return EWt.of(o).working.getState().working}function tlr(o,e){return EWt.of(o).working.subscribe(e)}function nlr(o,e){EWt.of(o).userPrompt.setState((n)=>n.waitingFor===e?n:{waitingFor:e})}function olr(o){return Vbi(o)!==void 0}function Vbi(o){return EWt.of(o).userPrompt.getState().waitingFor}function zQa(o,e){return EWt.of(o).userPrompt.subscribe(e)}
export{EWt,bin,vWt,tlr,nlr,olr,Vbi,zQa};
