// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{M}from"./chunk-gxs6n6hw.js";import{gE,yz,n$}from"./chunk-fq96j556.js";import{t}from"./chunk-nr4akrds.js";import{Ym}from"./chunk-zcwbv349.js";import{eS,pn}from"./chunk-whq6dad7.js";import{dO,Bll}from"./chunk-jg79aneg.js";import{Jvs}from"./chunk-81a63ffd.js";function rHr(){let n=Jvs();try{if(!dO())return n;let e=pn("flagSettings"),o=gE()??yz(),i=Bll();return{...n,analyticsDisabled:Ym(),settingsArgumentKeys:Object.entries((e!==void 0&&o!==void 0?eS(e,o).settings:null)??{}).filter(([,r])=>r!==void 0).map(([r])=>r),managedSettingsArgumentKeys:Object.keys(n$()??{}),...i!==null&&{launcherSignInNotAskedReason:i}}}catch(e){return t(`[launcher-host-login] get_binary_version is answered with the build's readout alone (${M(e).name})`),n}}
export{rHr};
