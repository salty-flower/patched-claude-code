// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pe}from"./chunk-knv8t9y0.js";import{er}from"./chunk-8q1xh8ej.js";import{pzo,mzo,T7t,wje,Mre,GWr,Bpe,AJl,CJl}from"./chunk-dkfsz7c3.js";import{le}from"./chunk-eektcnv0.js";import{execFile as p}from"child_process";var y=le({tail:Promise.resolve()},(e)=>{e.tail=Promise.resolve()});var m=1e4,cga=250,d=[GWr,36],i=null,h;function lAd(){return h===!0}function dAd(){return Bpe().lastKnown}function cAd(e){Bpe().lastKnown=e}function l(e,{onlyAnsweredAbsence:t=!1,timeout:a=m}={}){return new Promise((o)=>{try{p("security",["find-generic-password","-a",Mre(),"-w","-s",e],{encoding:"utf-8",timeout:a,windowsHide:!0},(r,s)=>{let c=Boolean(r&&"killed"in r&&r.killed),n=!t||!r||d.includes(r.code);o(c||!n?null:{stdout:r?null:s?.trim()||null})})}catch{o(null)}})}function uga(){let e=er();if(i||e)return;let t=Bpe(),a=t.generation;return}async function WWr(e){if(!i)return;await(e===void 0?i:pe(i,e))}function rVs(){Bpe().legacyApiKeyPrefetch=null}
export{cga,lAd,dAd,cAd,uga,WWr,rVs};
