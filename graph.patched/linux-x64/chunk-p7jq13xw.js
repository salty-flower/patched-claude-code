// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mr}from"./chunk-ym37c03n.js";import{Re}from"./chunk-zc52keft.js";class i{working=mr({working:!1});userPrompt=mr({waitingFor:void 0})}var n=new Re(()=>new i);function txn(o,e){n.of(o).working.setState((r)=>r.working===e?r:{working:e})}function Bjo(o){return n.of(o).working.getState().working}function lBr(o,e){return n.of(o).working.subscribe(e)}function dBr(o,e){n.of(o).userPrompt.setState((r)=>r.waitingFor===e?r:{waitingFor:e})}function MBt(o){return ysa(o)!==void 0}function ysa(o){return n.of(o).userPrompt.getState().waitingFor}function O5l(o,e){return n.of(o).userPrompt.subscribe(e)}
export{txn,Bjo,lBr,dBr,MBt,ysa,O5l};
