// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{le}from"./chunk-eektcnv0.js";var s=["boot_process","boot_session","boot_load","boot_init","boot_mcp","boot_hydrate","boot_connect","open","attachments","prepare","schemas","normalize","build"],o=["stream","permission","tool","send"],i=["uploads","telemetry"];var a=["rest","after_stream",...s,...o,...i];function r(){}var t=le({clock:void 0},(e)=>{e.clock=void 0});function Kxl(e){t.clock?.setPhase(e)}function Vxl(e,n){t.clock?.setPhaseWithin(e,n)}function qxl(e,n){t.clock?.endPhaseWithin(e,n)}function AKn(e){return t.clock?.openWindow(e)??r}function C2i(e){return t.clock?.enterSpan(e)??"not_clocked"}function R2i(e){t.clock?.leaveSpan(e)}
export{Kxl,Vxl,qxl,AKn,C2i,R2i};
