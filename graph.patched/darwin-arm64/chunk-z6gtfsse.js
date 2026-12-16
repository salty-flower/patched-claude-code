// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{An,S,Wyt,Nf}from"./chunk-zcwbv349.js";import{ffr,Qj,jNe,kgn}from"./chunk-tgp4zzcj.js";import{jQt,GQt}from"./chunk-f5yc67b9.js";var UAt="tengu_violin_willow";function qPr(){try{let{value:e,source:o}=An(UAt,!1);return Nf(o)?e===!0:void 0}catch{return}}function LQt(){try{return S(UAt,!1)}catch{return!1}}function hdt(){return kgn()&&qPr()===!0}function C$t({cloudClient:e}){if(!e)return GQt()?ffr("tengu_violin_wood"):void 0;if(jNe())return"tengu_violin_wood";return qPr()===!1?UAt:void 0}async function O9i({cloudClient:e}){try{return e?await Qj()&&await Wyt(UAt):await jQt()}catch{return!1}}
export{UAt,qPr,LQt,hdt,C$t,O9i};
