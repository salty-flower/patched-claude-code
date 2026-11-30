// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{le}from"./chunk-eektcnv0.js";var s=["boot_process","boot_session","boot_load","boot_init","boot_mcp","boot_hydrate","boot_connect","open","attachments","prepare","schemas","normalize","build"],o=["stream","permission","tool","send"],i=["uploads","telemetry"];var a=["rest","after_stream",...s,...o,...i];function r(){}var t=le({clock:void 0},(e)=>{e.clock=void 0});function wIl(e){t.clock?.setPhase(e)}function bIl(e,n){t.clock?.setPhaseWithin(e,n)}function kIl(e,n){t.clock?.endPhaseWithin(e,n)}function SVn(e){return t.clock?.openWindow(e)??r}function WVi(e){return t.clock?.enterSpan(e)??"not_clocked"}function jVi(e){t.clock?.leaveSpan(e)}
export{wIl,bIl,kIl,SVn,WVi,jVi};
