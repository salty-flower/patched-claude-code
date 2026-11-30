// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{He,mi}from"./chunk-h5r42mbr.js";import{tr}from"./chunk-xq602sdx.js";var Cmo={};tr(Cmo,{booleanOfInput:()=>WBt,default:()=>Cmo,isHeldTrue:()=>Yis,numberInputHint:()=>vmo,numberOfInput:()=>Tmo});var WBt=(n)=>He(n)?!0:mi(n)?!1:void 0;var Yis=(n)=>n===!0||n==="true";function vmo(n){return`It takes a number${n.min!==void 0||n.max!==void 0?` between ${n.min??"-\u221E"} and ${n.max??"\u221E"}`:""}.`}function Tmo(n,e){let r=n.trim(),t=Number(r);return r!==""&&Number.isFinite(t)&&(e.min===void 0||t>=e.min)&&(e.max===void 0||t<=e.max)?t:void 0}export{WBt,Yis,vmo,Tmo,Cmo};
