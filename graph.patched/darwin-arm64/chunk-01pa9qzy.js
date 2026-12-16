// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mr}from"./chunk-yc07krj7.js";import{Re}from"./chunk-3tyvygsn.js";class i{working=mr({working:!1});userPrompt=mr({waitingFor:void 0})}var n=new Re(()=>new i);function EOn(o,e){n.of(o).working.setState((r)=>r.working===e?r:{working:e})}function nnn(o){return n.of(o).working.getState().working}function w6r(o,e){return n.of(o).working.subscribe(e)}function b6r(o,e){n.of(o).userPrompt.setState((r)=>r.waitingFor===e?r:{waitingFor:e})}function ZBt(o){return gma(o)!==void 0}function gma(o){return n.of(o).userPrompt.getState().waitingFor}function med(o,e){return n.of(o).userPrompt.subscribe(e)}
export{EOn,nnn,w6r,b6r,ZBt,gma,med};
