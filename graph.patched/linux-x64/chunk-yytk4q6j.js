// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{UKr}from"./chunk-g8p413ct.js";import{pRn}from"./chunk-tf6nrj0s.js";import{le}from"./chunk-eektcnv0.js";import{_t}from"./chunk-5wansapc.js";var r="ClaudeCode",rXt=`HKLM\\SOFTWARE\\Policies\\${r}`,m2o=`HKCU\\SOFTWARE\\Policies\\${r}`,GQn="Settings";var h2o=5000,vqs=60000,Bya=2097152,E0t="/mnt/c/Windows/System32/reg.exe";var FQl="unable to find the specified registry key or value",yD="/mnt/c/Program Files/ClaudeCode",o=le({isCoworkCloud:void 0},(e)=>{e.isCoworkCloud=void 0});function zQn(){if(o.isCoworkCloud===void 0){let e=process.env.CLAUDE_CODE_ENTRYPOINT;o.isCoworkCloud=UKr.some((t)=>t===e)}return o.isCoworkCloud}function $Ql(){o.isCoworkCloud=void 0,zQn()}function KQn(){let e=zQn();if(process.env.WSL_DISTRO_NAME&&!e)return!0;try{let t=_t("fs").readFileSync("/proc/version","utf8").toLowerCase();return pRn(t)}catch{return!1}}
export{rXt,m2o,GQn,h2o,vqs,Bya,E0t,FQl,yD,zQn,$Ql,KQn};
