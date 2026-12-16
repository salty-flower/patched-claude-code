// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{l}from"./chunk-xct2rwx3.js";import{t}from"./chunk-6h7haswc.js";import{r}from"./chunk-yqe5b9pc.js";class c{latched=void 0;v1Selected=!1;latch(e,o){this.latched=e,this.v1Selected=o}reset(){this.latched=void 0,this.v1Selected=!1}}var i=new c;function ZY(){if(i.latched!==void 0)return i.latched;let e=r.MCP_SDK_GENERATION,o=e==="v1"||e==="v2"?e:void 0;if(e!==void 0&&o===void 0)t(`MCP_SDK_GENERATION=${e} is invalid; expected 'v1' or 'v2' \u2014 ignoring`,{level:"warn"});let d=o??"v2",n="v2",a=o===void 0?"default":d===n?"env":"env_v1_compat";if(i.latch(n,d==="v1"),d!==n)t("The v1 MCP client was selected, but this build has only the v2 client. It uses the older handshake and relaxed sign-in checks.",{level:"warn"});return t(`mcp runtime arm: ${n} (source: ${a})`),l("tengu_mcp_sdk_generation",{generation:p(n),source:p(a)}),n}function Cz(){return ZY(),i.v1Selected}
export{ZY,Cz};
