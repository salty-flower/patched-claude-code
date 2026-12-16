// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k,dr}from"./chunk-gxs6n6hw.js";import{rt}from"./chunk-gjwxd6ta.js";import{c,m}from"./chunk-g34f0fj3.js";import{t}from"./chunk-nr4akrds.js";import{ft}from"./chunk-f7mq22yc.js";import{sp}from"./chunk-3sgya0kt.js";import{At}from"./chunk-raph4zjg.js";import{vt}from"./chunk-whq6dad7.js";import{v7e}from"./chunk-rj3hd869.js";import{GHe}from"./chunk-y3apbmfm.js";import{KKt}from"./chunk-2h1gpv7f.js";import{ae}from"./chunk-5pjvj5et.js";import{promises as n}from"fs";import*as w from"os";import*as o from"path";var TVi="com.anthropic.claude-code-url-handler",f="Claude Code URL Handler",h="claude-code-url-handler.desktop",P="Claude Code URL Handler.app",d=o.join(w.homedir(),"Applications",P),u=o.join(d,"Contents","MacOS","claude");function l(){return o.join(KKt(),"applications",h)}var p=`HKEY_CURRENT_USER\\Software\\Classes\\${v7e}`,y=`${p}\\shell\\open\\command`,g=86400000;function C(e){return`Exec="${e}" --handle-uri %u`}function E(e){return`"${e}" --handle-uri "%1"`}async function D(e){let r=o.join(d,"Contents");try{await n.rm(d,{recursive:!0})}catch(s){if(k(s)!=="ENOENT")throw s}await n.mkdir(o.dirname(u),{recursive:!0});let i=`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>${TVi}</string>
  <key>CFBundleName</key>
  <string>${f}</string>
  <key>CFBundleExecutable</key>
  <string>claude</string>
  <key>CFBundleVersion</key>
  <string>1.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>LSBackgroundOnly</key>
  <true/>
  <key>CFBundleURLTypes</key>
  <array>
    <dict>
      <key>CFBundleURLName</key>
      <string>Claude Code Deep Link</string>
      <key>CFBundleURLSchemes</key>
      <array>
        <string>${v7e}</string>
      </array>
    </dict>
  </array>
</dict>
</plist>`;await n.writeFile(o.join(r,"Info.plist"),i),await n.symlink(e,u),await At("/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister",["-R",d],{useCwd:!1}),t(`Registered ${v7e}:// protocol handler at ${d}`)}async function _(e){await n.mkdir(o.dirname(l()),{recursive:!0});let r=`[Desktop Entry]
Name=${f}
Comment=Handle ${v7e}:// deep links for Claude Code
${C(e)}
Type=Application
NoDisplay=true
MimeType=x-scheme-handler/${v7e};
`;await n.writeFile(l(),r);let i=await sp("xdg-mime");if(i){let{code:a}=await At(i,["default",h,`x-scheme-handler/${v7e}`],{useCwd:!1});if(a!==0)throw Object.assign(Error(`xdg-mime exited with code ${a}`),{code:"XDG_MIME_FAILED"})}t(`Registered ${v7e}:// protocol handler at ${l()}`)}async function F(e){for(let r of[["add",p,"/ve","/d",`URL:${f}`,"/f"],["add",p,"/v","URL Protocol","/d","","/f"],["add",y,"/ve","/d",E(e),"/f"]]){let{code:i}=await At("reg",r,{useCwd:!1});if(i!==0)throw Object.assign(Error(`reg add exited with code ${i}`),{code:"REG_FAILED"})}t(`Registered ${v7e}:// protocol handler in Windows registry`)}async function L(e){let r=e??await fNs();switch("darwin"){case"darwin":await D(r);break;case"linux":await _(r);break;case"win32":await F(r);break;default:throw Error("Unsupported platform: darwin")}}async function fNs(){let e=GHe();try{return await n.realpath(e),e}catch{return process.execPath}}async function S(e){try{switch("darwin"){case"darwin":return await n.readlink(u)===e;case"linux":return(await n.readFile(l(),"utf8")).includes(C(e));case"win32":{let{stdout:r,code:i}=await At("reg",["query",y,"/ve"],{useCwd:!1});return i===0&&r.includes(E(e))}default:return!1}}catch{return!1}}async function bMl(e){if(vt().disableDeepLinkRegistration==="disable")return;if(!["darwin","linux","win32"].includes("darwin"))return;let r=await fNs();if(await S(r))return;let i=o.join(rt(),".deep-link-register-failed");if(ae()&&e!==void 0){let a=await e.stat(ft.state("deep-link-register-failed"));if(a.ok&&Date.now()-a.value.mtimeMs<g)return}else try{let a=await n.stat(i);if(Date.now()-a.mtimeMs<g)return}catch{}try{if(await L(r),c("deep_link_register"),t("Auto-registered claude-cli:// deep link protocol handler"),ae()&&e!==void 0)await e.delete(ft.state("deep-link-register-failed"));else await n.rm(i,{force:!0}).catch(()=>{})}catch(a){let s=dr(a);if(m("deep_link_register",s??"register_failed"),t(`Failed to auto-register deep link protocol handler: ${a instanceof Error?a.message:String(a)}`,{level:"warn"}),s==="EACCES"||s==="ENOSPC")if(ae()&&e!==void 0)await e.write(ft.state("deep-link-register-failed"),"",{publishDiscipline:"inPlace"});else await n.writeFile(i,"").catch(()=>{})}}
export{TVi,fNs,bMl};
