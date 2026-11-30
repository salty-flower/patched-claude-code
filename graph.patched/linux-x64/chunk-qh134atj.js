// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ea}from"./chunk-gjjtkxs3.js";import{vt}from"./chunk-q49b1dcn.js";var DAo=(t,r)=>!ea(t.ino)&&t.dev===r.dev&&t.ino===r.ino;function Gut(t){let r=t.match(/^([A-Z]):(.*)$/i);if(r?.[1]===void 0||r[2]===void 0)return null;return`/mnt/${r[1].toLowerCase()}${r[2].replaceAll("\\","/")}`}class gVt{wslDistroName;constructor(t){this.wslDistroName=t}async toLocalPath(t){if(!t)return t;if(this.wslDistroName){let o=t.match(/^\\\\wsl(?:\.localhost|\$)\\([^\\]+)(.*)$/);if(o&&o[1]!==this.wslDistroName)return t}let{stdout:r,code:e}=await vt("wslpath",["-u",t],{useCwd:!1}),n=r.trim();if(e===0&&n)return n;return Gut(t)??t.replaceAll("\\","/")}async toIDEPath(t){if(!t)return t;let{stdout:r,code:e}=await vt("wslpath",["-w",t],{useCwd:!1}),n=r.trim();if(e===0&&n)return n;return t}}function RRl(t,r){let e=t.match(/^\\\\wsl(?:\.localhost|\$)\\([^\\]+)(.*)$/);if(e)return e[1]===r;return!0}
export{Gut,gVt,RRl,DAo};
