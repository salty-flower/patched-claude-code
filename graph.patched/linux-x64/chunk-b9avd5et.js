// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{De,pi}from"./chunk-qapb48jn.js";import{eo}from"./chunk-5wansapc.js";var Jpr={};eo(Jpr,{booleanOfInput:()=>E1t,default:()=>Jpr,isHeldTrue:()=>Xss,numberInputHint:()=>Ypr,numberOfInput:()=>Xpr});var E1t=(n)=>De(n)?!0:pi(n)?!1:void 0;var Xss=(n)=>n===!0||n==="true";function Ypr(n){return`It takes a number${n.min!==void 0||n.max!==void 0?` between ${n.min??"-\u221E"} and ${n.max??"\u221E"}`:""}.`}function Xpr(n,e){let r=n.trim(),t=Number(r);return r!==""&&Number.isFinite(t)&&(e.min===void 0||t>=e.min)&&(e.max===void 0||t<=e.max)?t:void 0}export{E1t,Xss,Ypr,Xpr,Jpr};
