// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{L}from"./chunk-dw4qt6hy.js";import{hv,fK,Q$}from"./chunk-jrabtc4a.js";import{t}from"./chunk-6h7haswc.js";import{Vm}from"./chunk-v1kyay09.js";import{Jy,pn}from"./chunk-qzxj00db.js";import{iO,gil}from"./chunk-8r2bffvq.js";import{kAs}from"./chunk-dhp0r348.js";function qCr(){let n=kAs();try{if(!iO())return n;let e=pn("flagSettings"),o=hv()??fK(),i=gil();return{...n,analyticsDisabled:Vm(),settingsArgumentKeys:Object.entries((e!==void 0&&o!==void 0?Jy(e,o).settings:null)??{}).filter(([,r])=>r!==void 0).map(([r])=>r),managedSettingsArgumentKeys:Object.keys(Q$()??{}),...i!==null&&{launcherSignInNotAskedReason:i}}}catch(e){return t(`[launcher-host-login] get_binary_version is answered with the build's readout alone (${L(e).name})`),n}}
export{qCr};
