// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pe,Fy,Ee,Fv}from"./chunk-fq96j556.js";import{Vr,Hp}from"./chunk-h9ph5vmq.js";import{fe,ZN}from"./chunk-whq6dad7.js";import{Yce}from"./chunk-nbkazhda.js";function W5e(){if(Ee())return!1;return Vr().some((e)=>!Hp.has(e)&&fe(e)?.permissions?.denyInsteadOfPrompting===!0)||ZN().some((e)=>e.permissions?.denyInsteadOfPrompting===!0)}function Pds(e){let o=W5e();if(o===(e.denyInsteadOfPrompting===!0))return e;return{...e,denyInsteadOfPrompting:o,shouldAvoidPermissionPrompts:o||e.avoidsPromptsByNature===!0}}function Eor(){if(Fv().length>0&&pe())return!1;if(pe()&&!Yce(Fy()))return!1;return!0}function f9(){return!W5e()&&Eor()}
export{W5e,Pds,Eor,f9};
