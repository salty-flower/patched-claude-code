// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N3s}from"./chunk-kpsx6rkm.js";import{kr,ure}from"./chunk-8nmeaj5s.js";import{s}from"./chunk-xc5r471z.js";import{NKr,Bnd}from"./chunk-3h03n3jx.js";function Jqe(){return s.CLAUDE_CODE_REMOTE_TOOLS_FORWARD===!0||NKr()}function Bu(){return NKr()||N3s()!==!1}function sZi(){return Bnd()||N3s()==="run"}function B5t(){return ure()?.desktopAppTakenAway===!0}function iZi(e=!0){if(e!==B5t())kr().desktopAppTakenAway=e||void 0}function HWl(){return ure()?.desktopAppInReach===!0}function d0o(){kr().desktopAppInReach=!0}function oBe(){return Jqe()&&!Bu()}function cz(){return Jqe()&&!Bu()&&!jSn()}function jSn(){return ure()?.takesMachinesMcpToolsAlone===!0}function W4(){return cz()}
export{Jqe,Bu,sZi,B5t,iZi,HWl,d0o,oBe,cz,jSn,W4};
