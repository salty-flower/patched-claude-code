// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge,q_,Ve,hv}from"./chunk-kpsx6rkm.js";import{Jo,Xf}from"./chunk-h1d9cca0.js";import{me,Gz}from"./chunk-xygbzv11.js";import{Oie}from"./chunk-2y83twhx.js";function _Ue(){if(Ve())return!1;return Jo().some((e)=>!Xf.has(e)&&me(e)?.permissions?.denyInsteadOfPrompting===!0)||Gz().some((e)=>e.permissions?.denyInsteadOfPrompting===!0)}function tOo(e){let o=_Ue();if(o===(e.denyInsteadOfPrompting===!0))return e;return{...e,denyInsteadOfPrompting:o,shouldAvoidPermissionPrompts:o||e.avoidsPromptsByNature===!0}}function l3i(){if(hv().length>0&&ge())return!1;if(ge()&&!Oie(q_()))return!1;return!0}function C4(){return!_Ue()&&l3i()}
export{_Ue,tOo,l3i,C4};
