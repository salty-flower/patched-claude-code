// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fe}from"./chunk-qzxj00db.js";import{e2}from"./chunk-j4wpv23t.js";import{aA}from"./chunk-b8fjhkvc.js";import{hg}from"./chunk-kay0d4j5.js";import{MKi,rxr}from"./chunk-a6x6dsy3.js";import{gQ}from"./chunk-bdv2j0gp.js";var H7n={on:`\uD83D\uDD12 ${MKi.on}`,off:`\uD83D\uDD12 ${MKi.off}`};function IKi(e){if(!e.isBuiltin)return e;let n=aA(e.name)?.displayName??rxr(e.name);return{...e,manifest:{...e.manifest,displayName:n}}}function N7n(e){let n=aA(e.name),[t=""]=(e.manifest.description??"").split(/[:;,.](?:\s|$)|\s[\u2014(]/,1),i=n?.enabledFromPolicyOnly?e.enabled===!0:e2(fe("policySettings")?.enabledPlugins,e.source);return{summary:n?.summary??t,group:n?.category??"other",isOnByDefault:e.manifest.defaultEnabled??!0,...i!==void 0&&{lock:i===!0?"on":"off"}}}function cvn({name:e,config:n}){if(n.scope!=="dynamic")return;let t=hg.ownerOfKey(e);return n.pluginSource??(t===void 0?void 0:gQ(t))}
export{H7n,IKi,N7n,cvn};
