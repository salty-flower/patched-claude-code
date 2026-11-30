// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{A}from"./chunk-04a43aph.js";import{CR}from"./chunk-fqmmqn1p.js";import{Sm}from"./chunk-ha1ca2x9.js";import{j}from"./chunk-0e40zycy.js";class s{closes=void 0}var l=new j(()=>new s);function Oto(e,n,{isSameLaunch:t}){}function Ito(){if(A()!=="windows"||!process.stdin.isTTY)return;try{process.stdin.setRawMode(!0),process.stdin.setRawMode(!1)}catch{}}function Mto(e){{let n=(o)=>o.toUpperCase()===CR;for(let o of Object.keys(e).filter(n))delete e[o];let t=Sm();for(let o of Object.keys(t).filter(n))e[o]=t[o]}}
export{Oto,Ito,Mto};
