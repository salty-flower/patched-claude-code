// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{QWi}from"./chunk-fq96j556.js";import{bo,eq}from"./chunk-nev07cb1.js";import{r}from"./chunk-3sgya0kt.js";import{pAr,fmc}from"./chunk-p6c67wxy.js";function Wot(){return r.CLAUDE_CODE_REMOTE_TOOLS_FORWARD===!0||pAr()}function Nm(){return pAr()||QWi()!==!1}function LJa(){return fmc()||QWi()==="run"}function Lmn(){return eq()?.desktopAppTakenAway===!0}function MJa(e=!0){if(e!==Lmn())bo().desktopAppTakenAway=e||void 0}function u5d(){return eq()?.desktopAppInReach===!0}function __s(){bo().desktopAppInReach=!0}function Q9e(){return Wot()&&!Nm()}function t6(){return Wot()&&!Nm()&&!pKt()}function pKt(){return eq()?.takesMachinesMcpToolsAlone===!0}function Bdr(){return Nm()||pKt()}function M9(){return t6()}
export{Wot,Nm,LJa,Lmn,MJa,u5d,__s,Q9e,t6,pKt,Bdr,M9};
