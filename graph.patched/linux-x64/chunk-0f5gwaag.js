// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ie}from"./chunk-085g9rp2.js";import{to}from"./chunk-a47n0g33.js";import{zvs,Kvs,gyn,C9e,vfe,kgr,s8,Src,wrc}from"./chunk-qga6y46j.js";import{execFile as d}from"child_process";var y={tail:Promise.resolve()};var m=1e4,Xdl=250,f=36,h=[kgr,f],i=null,g;function a0c(){return g===!0}function l0c(){return s8().lastKnown}function d0c(o){s8().lastKnown=o}function l(o,{onlyAnsweredAbsence:n=!1,timeout:a=m}={}){return new Promise((r)=>{try{d("security",["find-generic-password","-a",vfe(),"-w","-s",o],{encoding:"utf-8",timeout:a,windowsHide:!0},(t,s)=>{let c=Boolean(t&&"killed"in t&&t.killed),e=!n||!t||h.includes(t.code);r(c||!e?null:{stdout:t?null:s?.trim()||null,...n&&t?.code===f&&{isLocked:!0}})})}catch{r(null)}})}function Jdl(){let o=to();if(i||o)return;let n=s8(),a=n.generation;return}async function bgr(o){if(!i)return;await(o===void 0?i:ie(i,o))}function aDi(){s8().legacyApiKeyPrefetch=null}
export{Xdl,a0c,l0c,d0c,Jdl,bgr,aDi};
