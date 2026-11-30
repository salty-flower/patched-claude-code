// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{At}from"./chunk-rtrpjy8e.js";import{Wy}from"./chunk-b1veg6gh.js";import{MYt}from"./chunk-2zpkqm46.js";import{R_}from"./chunk-0sar3p2s.js";var ay="MEMORY.md",lV=200,rSe=25000,HWs=4*rSe,Dht=200,hBe=4096;function Lht(t){let r=t.trim();return{trimmed:r,lineCount:At(r,`
`)+1,byteCount:r.length}}function TO(t){return t.normalize("NFC").toLowerCase()}function xae(t){let r=t?.lastIndexOf("/")??-1;if(r<=0)return"";let n=t.slice(0,r+1);return n.split("/").some((e)=>e.startsWith("."))?"":n}var BMt="This directory already exists \u2014 write to it directly with the Write tool (do not run mkdir or check for its existence).",DWs="Both directories already exist \u2014 write to them directly with the Write tool (do not run mkdir or check for their existence).";function TG(t){let r="";for(let n of MYt(Wy(t.replace(/\r\n?|[\u2028\u2029]/g,`
`)))){let e=n.codePointAt(0),o=e!==9&&e!==10&&(e<32||e>=127&&e<=159);r+=o?"\uFFFD":n}return r}function QQ(t){return R_(c(t))}function e1r(t){return PYn(t)||/[\p{Cc}\u2028\u2029]/u.test(t)}function Y$o(t){return QQ(t.replace(/[\t\n\r\u2028\u2029]/g,""))}var _aa=new Set([8204,8205,65038,65039]),i=/^[\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{DI}]$/u;function PYn(t){let r=t.codePointAt(0);if(_aa.has(r)||r===9||r===10||r===13)return!1;return i.test(t)||r<32||r>=127&&r<=159}var s=/(?![\u200c\u200d\ufe0e\ufe0f])[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{DI}]/gu;function c(t){let r=t.replace(/\r\n?|[\u2028\u2029]/g,`
`).replace(s,"");return Buffer.from(r).toString()}
export{ay,lV,rSe,HWs,Dht,hBe,Lht,TO,xae,BMt,DWs,TG,QQ,e1r,Y$o,_aa,PYn};
