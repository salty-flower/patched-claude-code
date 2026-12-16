// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ive}from"./chunk-at7pzr81.js";import{tGa,PWe}from"./chunk-wb6xyj0k.js";var aua=ive(["ask_decision"]).map((n)=>`__${n}`);function a(n,t){if(!aua.some((e)=>n.endsWith(e)))return typeof t?.text==="string"?t.text:"";if(typeof t?.question!=="string")return"";return`Options: ${(Array.isArray(t.options)?t.options:[]).flatMap((e)=>typeof e==="object"&&e!==null&&("label"in e)&&typeof e.label==="string"?[e.label]:[]).join(" / ")}
${t.question}`}function lua(n,t=[],o=!1){let s=n.message.content;if(!Array.isArray(s))return"";let e=PWe();if(e.size===0)return"";return s.flatMap((r)=>{if(r.type!=="tool_use")return[];if(!e.has(r.name))return t.filter((i)=>i.replCallId===r.id&&(o||!i.toAnotherAgent)).map((i)=>i.text);if(!o&&!tGa(r.name))return[];let l=r.input;return[a(r.name,l)]}).filter(Boolean).join(`
`)}var p=8;class btn{#t=[];note(n,t,o){let s=a(t,o);if(!s)return;if(this.#t.push({replCallId:n,text:s,...!tGa(t)&&{toAnotherAgent:!0}}),this.#t.length>p)this.#t.shift()}take(){return this.#t.splice(0)}clear(){this.#t.length=0}}
export{aua,lua,btn};
