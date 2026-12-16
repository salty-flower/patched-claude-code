// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{vn,S,kyt,Lf}from"./chunk-v1kyay09.js";import{tur,VW,PNe,jhn}from"./chunk-edhd8qdb.js";import{hQt,gQt}from"./chunk-pw5m2wc3.js";var wEt="tengu_violin_willow";function BIr(){try{let{value:e,source:o}=vn(wEt,!1);return Lf(o)?e===!0:void 0}catch{return}}function sQt(){try{return S(wEt,!1)}catch{return!1}}function edt(){return jhn()&&BIr()===!0}function tUt({cloudClient:e}){if(!e)return gQt()?tur("tengu_violin_wood"):void 0;if(PNe())return"tengu_violin_wood";return BIr()===!1?wEt:void 0}async function z5i({cloudClient:e}){try{return e?await VW()&&await kyt(wEt):await hQt()}catch{return!1}}
export{wEt,BIr,sQt,edt,tUt,z5i};
