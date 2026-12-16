// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{lr,TO,wR}from"./chunk-a47n0g33.js";import{j}from"./chunk-jrabtc4a.js";import{os,ft}from"./chunk-9sean2jj.js";import{t}from"./chunk-6h7haswc.js";import{QRe,dgt}from"./chunk-jqtj4hqz.js";import{ae}from"./chunk-3ambs1f6.js";import{mkdir as p,writeFile as g}from"fs/promises";import{join as u,sep as w}from"path";var zP=524288,dcs=1048576,ejd="workflow-";function WRe(r){return r.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"workflow"}function Cun(){return u(dgt(),j(),"workflows","scripts")+w}function m(r,o){return`${Cun()}${WRe(r)}-${o}.js`}function ccs(r,o,s,n){let a=Cun(),e=m(r,o),c=`${WRe(r)}-${o}.js`;return(async()=>{let l=ae()&&n?QRe(dgt()):void 0,f=j();try{if(await p(a,{recursive:!0,mode:448}),ae()&&n&&l!==void 0&&os(c)){let i=await n.write(ft.sidecar(l,f,["workflows","scripts",c]),s,{publishDiscipline:"inPlace",mode:384});if(!i.ok)t(`Failed to persist workflow script to ${e}: ${i.error.code}`,{level:"warn"});return}await g(e,s,{encoding:"utf-8",mode:384})}catch(i){t(`Failed to persist workflow script to ${e}: ${i}`,{level:"warn"})}})(),e}function dHe(r){return r.replaceAll(`\r
`,`
`)}function tjd(r,o){return lr(r)||TO(r)||wR(r)||wR(o)?`Network (UNC, NT-namespace, or automount) paths are not allowed for workflow scriptPath: ${r}`:null}
export{zP,dcs,ejd,WRe,Cun,ccs,dHe,tjd};
