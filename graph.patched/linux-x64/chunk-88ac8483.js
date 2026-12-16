// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k,dr}from"./chunk-dw4qt6hy.js";import{rt}from"./chunk-a47n0g33.js";import{c,m}from"./chunk-dwtesng1.js";import{t}from"./chunk-6h7haswc.js";import{ft}from"./chunk-9sean2jj.js";import{op}from"./chunk-yqe5b9pc.js";import{vt}from"./chunk-276453m4.js";import{Ct}from"./chunk-qzxj00db.js";import{u9e}from"./chunk-vv1bam89.js";import{Cxe}from"./chunk-tjwexraj.js";import{l6t}from"./chunk-0na8v2xy.js";import{ae}from"./chunk-3ambs1f6.js";import{promises as n}from"fs";import*as w from"os";import*as o from"path";var P="com.anthropic.claude-code-url-handler",f="Claude Code URL Handler",h="claude-code-url-handler.desktop",D="Claude Code URL Handler.app",d=o.join(w.homedir(),"Applications",D),u=o.join(d,"Contents","MacOS","claude");function l(){return o.join(l6t(),"applications",h)}var p=`HKEY_CURRENT_USER\\Software\\Classes\\${u9e}`,y=`${p}\\shell\\open\\command`,g=86400000;function C(e){return`Exec="${e}" --handle-uri %u`}function E(e){return`"${e}" --handle-uri "%1"`}async function _(e){let r=o.join(d,"Contents");try{await n.rm(d,{recursive:!0})}catch(s){if(k(s)!=="ENOENT")throw s}await n.mkdir(o.dirname(u),{recursive:!0});let i=`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>${P}</string>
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
        <string>${u9e}</string>
      </array>
    </dict>
  </array>
</dict>
</plist>`;await n.writeFile(o.join(r,"Info.plist"),i),await n.symlink(e,u),await vt("/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister",["-R",d],{useCwd:!1}),t(`Registered ${u9e}:// protocol handler at ${d}`)}async function F(e){await n.mkdir(o.dirname(l()),{recursive:!0});let r=`[Desktop Entry]
Name=${f}
Comment=Handle ${u9e}:// deep links for Claude Code
${C(e)}
Type=Application
NoDisplay=true
MimeType=x-scheme-handler/${u9e};
`;await n.writeFile(l(),r);let i=await op("xdg-mime");if(i){let{code:a}=await vt(i,["default",h,`x-scheme-handler/${u9e}`],{useCwd:!1});if(a!==0)throw Object.assign(Error(`xdg-mime exited with code ${a}`),{code:"XDG_MIME_FAILED"})}t(`Registered ${u9e}:// protocol handler at ${l()}`)}async function L(e){for(let r of[["add",p,"/ve","/d",`URL:${f}`,"/f"],["add",p,"/v","URL Protocol","/d","","/f"],["add",y,"/ve","/d",E(e),"/f"]]){let{code:i}=await vt("reg",r,{useCwd:!1});if(i!==0)throw Object.assign(Error(`reg add exited with code ${i}`),{code:"REG_FAILED"})}t(`Registered ${u9e}:// protocol handler in Windows registry`)}async function S(e){let r=e??await F0s();switch("linux"){case"darwin":await _(r);break;case"linux":await F(r);break;case"win32":await L(r);break;default:throw Error("Unsupported platform: linux")}}async function F0s(){let e=Cxe();try{return await n.realpath(e),e}catch{return process.execPath}}async function x(e){try{switch("linux"){case"darwin":return await n.readlink(u)===e;case"linux":return(await n.readFile(l(),"utf8")).includes(C(e));case"win32":{let{stdout:r,code:i}=await vt("reg",["query",y,"/ve"],{useCwd:!1});return i===0&&r.includes(E(e))}default:return!1}}catch{return!1}}async function YIl(e){if(Ct().disableDeepLinkRegistration==="disable")return;if(!["darwin","linux","win32"].includes("linux"))return;let r=await F0s();if(await x(r))return;let i=o.join(rt(),".deep-link-register-failed");if(ae()&&e!==void 0){let a=await e.stat(ft.state("deep-link-register-failed"));if(a.ok&&Date.now()-a.value.mtimeMs<g)return}else try{let a=await n.stat(i);if(Date.now()-a.mtimeMs<g)return}catch{}try{if(await S(r),c("deep_link_register"),t("Auto-registered claude-cli:// deep link protocol handler"),ae()&&e!==void 0)await e.delete(ft.state("deep-link-register-failed"));else await n.rm(i,{force:!0}).catch(()=>{})}catch(a){let s=dr(a);if(m("deep_link_register",s??"register_failed"),t(`Failed to auto-register deep link protocol handler: ${a instanceof Error?a.message:String(a)}`,{level:"warn"}),s==="EACCES"||s==="ENOSPC")if(ae()&&e!==void 0)await e.write(ft.state("deep-link-register-failed"),"",{publishDiscipline:"inPlace"});else await n.writeFile(i,"").catch(()=>{})}}
export{F0s,YIl};
