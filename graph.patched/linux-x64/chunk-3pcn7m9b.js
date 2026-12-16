// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pe,Ly,ve,DC}from"./chunk-jrabtc4a.js";import{Kr,Rp}from"./chunk-1pdsdjmk.js";import{fe,QN}from"./chunk-qzxj00db.js";import{$ce}from"./chunk-n4b402zz.js";function xYe(){if(ve())return!1;return Kr().some((e)=>!Rp.has(e)&&fe(e)?.permissions?.denyInsteadOfPrompting===!0)||QN().some((e)=>e.permissions?.denyInsteadOfPrompting===!0)}function $as(e){let o=xYe();if(o===(e.denyInsteadOfPrompting===!0))return e;return{...e,denyInsteadOfPrompting:o,shouldAvoidPermissionPrompts:o||e.avoidsPromptsByNature===!0}}function qtr(){if(DC().length>0&&pe())return!1;if(pe()&&!$ce(Ly()))return!1;return!0}function t3(){return!xYe()&&qtr()}
export{xYe,$as,qtr,t3};
