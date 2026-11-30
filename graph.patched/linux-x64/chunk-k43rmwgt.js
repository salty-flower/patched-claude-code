// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{os}from"./chunk-88hqrw1a.js";import{Fe}from"./chunk-qr777a8f.js";class r{working=os({working:!1});userPrompt=os({waitingFor:void 0})}var FBt=new Fe(()=>new r);function Eon(o,e){FBt.of(o).working.setState((n)=>n.working===e?n:{working:e})}function pfr(o){return FBt.of(o).working.getState().working}function vno(o,e){return FBt.of(o).working.subscribe(e)}function Tno(o,e){FBt.of(o).userPrompt.setState((n)=>n.waitingFor===e?n:{waitingFor:e})}function Ano(o){return rmi(o)!==void 0}function rmi(o){return FBt.of(o).userPrompt.getState().waitingFor}function K6a(o,e){return FBt.of(o).userPrompt.subscribe(e)}
export{FBt,Eon,pfr,vno,Tno,Ano,rmi,K6a};
