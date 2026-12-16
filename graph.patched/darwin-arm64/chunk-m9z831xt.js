// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fe}from"./chunk-whq6dad7.js";import{i6}from"./chunk-5xf9g5cx.js";import{cT}from"./chunk-rj49143t.js";import{yg}from"./chunk-0cxpjrxc.js";import{k3i,lxr}from"./chunk-5yg0806j.js";import{EQ}from"./chunk-4emvr1d8.js";var gXn={on:`\uD83D\uDD12 ${k3i.on}`,off:`\uD83D\uDD12 ${k3i.off}`};function b3i(e){if(!e.isBuiltin)return e;let n=cT(e.name)?.displayName??lxr(e.name);return{...e,manifest:{...e.manifest,displayName:n}}}function _Xn(e){let n=cT(e.name),[t=""]=(e.manifest.description??"").split(/[:;,.](?:\s|$)|\s[\u2014(]/,1),i=n?.enabledFromPolicyOnly?e.enabled===!0:i6(fe("policySettings")?.enabledPlugins,e.source);return{summary:n?.summary??t,group:n?.category??"other",isOnByDefault:e.manifest.defaultEnabled??!0,...i!==void 0&&{lock:i===!0?"on":"off"}}}function MEn({name:e,config:n}){if(n.scope!=="dynamic")return;let t=yg.ownerOfKey(e);return n.pluginSource??(t===void 0?void 0:EQ(t))}
export{gXn,b3i,_Xn,MEn};
