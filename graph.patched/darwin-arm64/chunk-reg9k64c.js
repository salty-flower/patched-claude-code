// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge,X_,Ke,gv}from"./chunk-bhankhfx.js";import{Jr,Jf}from"./chunk-0m2ek6rp.js";import{he,QG}from"./chunk-bvxf13mq.js";import{Gie}from"./chunk-0jz0e164.js";function xUe(){if(Ke())return!1;return Jr().some((e)=>!Jf.has(e)&&he(e)?.permissions?.denyInsteadOfPrompting===!0)||QG().some((e)=>e.permissions?.denyInsteadOfPrompting===!0)}function lIr(e){let o=xUe();if(o===(e.denyInsteadOfPrompting===!0))return e;return{...e,denyInsteadOfPrompting:o,shouldAvoidPermissionPrompts:o||e.avoidsPromptsByNature===!0}}function Z9i(){if(gv().length>0&&ge())return!1;if(ge()&&!Gie(X_()))return!1;return!0}function Hq(){return!xUe()&&Z9i()}
export{xUe,lIr,Z9i,Hq};
