// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d,X}from"./chunk-gxs6n6hw.js";import{r}from"./chunk-3sgya0kt.js";import{_}from"./chunk-nr4akrds.js";import{QKn}from"./chunk-35aa17kr.js";import{At}from"./chunk-raph4zjg.js";import{LS,iel,ael,Phn}from"./chunk-r9kjm04t.js";import{mn}from"./chunk-3r469671.js";import{f6d}from"./chunk-k27b6jjp.js";import{pxe}from"./chunk-2h1gpv7f.js";import{tp}from"./chunk-mkrtgw18.js";import{V_}from"./chunk-kqyqnk48.js";import{access as R,mkdir as T,readFile as A,stat as k,unlink as N,writeFile as M}from"fs/promises";import{homedir as y}from"os";import{join as f}from"path";import{setTimeout as b}from"timers/promises";var s="com.anthropic.claude-daemon";function c(){return{useCwd:!1,useToolMemoryCgroup:!1,env:QKn(),extendEnv:!1}}async function z1t(){return!0}function k1s(){if(!V_())return process.argv[1];return f(pxe(),"claude")}function p(e){return mn(e.replace(/[\r\n]/g," "))}function NOr(e){return}function w(){return f(y(),"Library","LaunchAgents",`${s}.plist`)}function C(){let e=r.XDG_CONFIG_HOME||f(y(),".config");return f(e,"systemd","user",`${s}.service`)}async function j0l(){return!1}function D(){return`gui/${process.getuid()}`}function h(){return`${D()}/${s}`}async function lNo(e){let{jsonPath:t,logPath:n}=e,i=await Phn();if(i)return{ok:!1,error:`${i} \u2014 refusing to install a service that would run unwrapped`,serviceId:s,servicePath:""};let m=[...LS(),k1s()],o=tp(()=>r.PATH)||"/usr/local/bin:/usr/bin:/bin",l=Object.entries({PATH:o,...f6d()});{let a=w();try{await T(f(y(),"Library","LaunchAgents"),{recursive:!0}),await M(a,`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${s}</string>
  <key>ProgramArguments</key><array>
${m.map((u)=>`    <string>${p(u)}</string>`).join(`
`)}
    <string>daemon</string>
    <string>--json-path</string>
    <string>${p(t)}</string>
    <string>--log-file</string>
    <string>${p(n)}</string>
    <string>--origin</string>
    <string>service</string>
  </array>
  <key>EnvironmentVariables</key><dict>
${l.map(([u,v])=>`    <key>${u}</key><string>${p(v)}</string>`).join(`
`)}
  </dict>
  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Interactive</string>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>${p(n)}</string>
  <key>StandardErrorPath</key><string>${p(n)}</string>
</dict></plist>
`,"utf8")}catch(u){return{ok:!1,error:d(u),serviceId:s,servicePath:a}}await At("launchctl",["bootout",h()],c());let g=Date.now()+20000;while(Date.now()<g&&await BVe())await b(100);let{code:S,stderr:x,error:E}=await At("launchctl",["bootstrap",D(),a],c());if(S!==0)return{ok:!1,error:x||E||"launchctl bootstrap failed",serviceId:s,servicePath:a};return{ok:!0,serviceId:s,servicePath:a}}return{ok:!1,error:`service install not available on ${"darwin"} \u2014 the daemon runs on demand instead`,serviceId:s,servicePath:""}}async function AJn(){{let e=w();await At("launchctl",["bootout",h()],c());try{await N(e)}catch(t){if(!X(t))return{ok:!1,error:d(t)}}return{ok:!0}}return{ok:!1,error:"service uninstall not available on darwin"}}async function FOr(){return P("start")}async function dNo(){return P("stop")}async function G0l(){return P("restart")}async function P(e){{let t=h(),n;switch(e){case"start":n=["kickstart",t];break;case"stop":n=["kill","SIGTERM",t];break;case"restart":{await At("launchctl",["kill","SIGTERM",t],c());let l=!1;for(let a=0;a<200;a++){let g=await At("launchctl",["print",t],c());if(g.code!==0||!/^\s*pid = /m.test(g.stdout)){l=!0;break}await b(50)}if(!l)return{ok:!1,error:"daemon did not exit within 10s of SIGTERM; restart aborted before kickstart"};n=["kickstart",t];break}}let{code:i,stderr:m,error:o}=await At("launchctl",n,c());if(i!==0){if(e==="stop")return{ok:!0};return{ok:!1,error:m||o||`launchctl ${n[0]} failed`}}return{ok:!0}}return{ok:!1,error:`service ${e} not available on ${"darwin"} \u2014 the daemon runs on demand instead`}}async function O(){let e=w();if(!e)return null;let t;try{let n=await k(e);if(!n.isFile()||n.size>1048576)return null;t=await A(e,"utf8")}catch{return null}return[...t.match(/<key>ProgramArguments<\/key><array>([\s\S]*?)<\/array>/)?.[1]?.matchAll(/<string>([^<]*)<\/string>/g)??[]].map((n)=>n[1])}function I(e,t){return e.replaceAll("&gt;",">").replaceAll("&lt;","<").replaceAll("&amp;","&")}async function $Or(){let e={execPathStale:!1,launcherPrefixDead:!1},t=await O();if(!t)return e;let n=t.lastIndexOf("daemon"),i=n>0?t[n-1]:void 0;if(!i)return e;try{await R(I(i,n-1))}catch{e.execPathStale=!0}let m=t.slice(0,n-1).map((o,l)=>I(o,l));for(let o of ael(m))if(!await iel(o)){e.launcherPrefixDead=!0;break}return e}async function BVe(){{let{code:e}=await At("launchctl",["print",h()],{...c(),timeout:5000});return e===0}return!1}
export{z1t,k1s,NOr,j0l,lNo,AJn,FOr,dNo,G0l,$Or,BVe};
