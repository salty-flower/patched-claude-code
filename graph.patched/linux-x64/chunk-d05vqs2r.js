// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ogt,GYl}from"./chunk-xv20h9sv.js";import{oe}from"./chunk-c2vd9y8r.js";import{IIe}from"./chunk-bf1f5m44.js";import{Qt,iye}from"./chunk-qbrae7hy.js";import{he}from"./chunk-gfea5xef.js";import{E}from"./chunk-jy8bh45d.js";var t="tengu_glowing_nygaard";function wO(){if(oe().readOthersWriting=!0,Ogt()!==void 0&&he(t,{safe:!0}))GYl()}function yUe(e){let r=Qt(e);return r?.mode==="owner"&&!r.isSharedLive&&!iye(r)}function TIr(e,r,n){return IIe(n,e,r)&&oe().readOthersWriting!==!0}function AIr(e,r,n){if(!yUe(e)&&!TIr(e,r,n))wO()}function pNl(e){return E(e)&&Object.values(e).some((r)=>E(r)&&(r.foreign===!0||Array.isArray(r.pulled)&&r.pulled.length>0))}
export{wO,yUe,TIr,AIr,pNl};
