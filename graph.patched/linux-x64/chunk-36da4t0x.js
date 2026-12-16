// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ft}from"./chunk-9sean2jj.js";import{k,yn}from"./chunk-dw4qt6hy.js";import{rt}from"./chunk-a47n0g33.js";import{pr,gr}from"./chunk-jrabtc4a.js";import{Dse}from"./chunk-dcwgpn60.js";import{ht,yt,S}from"./chunk-v1kyay09.js";import{r}from"./chunk-yqe5b9pc.js";import{ne}from"./chunk-6h7haswc.js";import{l}from"./chunk-xct2rwx3.js";import{K8e,Jol}from"./chunk-mwmz1mec.js";import{La,U_n,DLt,LLt}from"./chunk-eg2mabgs.js";import{Ic}from"./chunk-t5rg63ad.js";import{QM,QLe}from"./chunk-kfekh8gy.js";import{KC}from"./chunk-eph5xhwy.js";import{mPn}from"./chunk-9tw09apv.js";import{NE}from"./chunk-5ybrcp1f.js";import{fa}from"./chunk-78esz8ym.js";import{X7}from"./chunk-nx4kf9zr.js";import{ys}from"./chunk-g4qmcdfy.js";import{Vt}from"./chunk-2h8j9ypx.js";import{join as I}from"path";var y=Vt("./loopAutonomousPreamble-07qcyhv4.md.embedded.txt");var b=Vt("./loopAutonomousPreamblePersistent-3zqtkrvg.md.embedded.txt");function c(){if(r.CLAUDE_CODE_LOOP_PERSISTENT)return!0;return S("tengu_kairos_loop_persistent",!1)}function nXl(){let e=c()?b:y,t=mPn({forCloudSession:Boolean(r.CLAUDE_CODE_REMOTE)});return t?`${e.trimEnd()}

${t}
`:e}function oXl(){l("tengu_kairos_loop_persistent_activated",{variant:c()})}function a(e=!1){if(!QLe())return"";let o=!e&&c()?"newly blocked on a decision you won't make alone, you're ending the loop":"newly blocked on a decision you won't make alone, third straight tick with nothing to do, you're ending the loop";return`

Use ${QM} when the loop can't move further without the user, or when something landed that they'd want to act on now: ${o}, or a major update arrived (CI went red, a review changes the plan). Progress you made yourself isn't a trigger \u2014 the transcript covers that. One ping per state, not per tick.`}function L(){return`# Autonomous loop tick

Run the autonomous check using the loop instructions established earlier in this conversation. If you cannot find them, treat this as a no-op tick. The recurring cron will fire the next tick automatically \u2014 do not call ${La} from this tick.${a()}`}function d(){let e=ht(),t=X7(yt(e),e),o=KC(),n=o?`send a brief status update for this tick via ${Ic}`:"write a brief status update for this tick",i=t?`Immediately before re-arming, ${n}.`:`After re-arming, ${n}.`;return`

If a ${ys} is armed (check ${NE}), keep \`delaySeconds\` at 1200\u20131800s \u2014 the ${ys} is the wake signal and this is only the fallback heartbeat. If you were woken by a \`<task-notification>\`, handle the event before deciding whether to re-arm. ${i} ${LLt({preArmStatus:t,briefMode:o})} To stop the loop, call ${La} with \`stop: true\` and ${fa} the monitor (use ${NE} to find its task ID if no longer in context).`}function R(){return`# Autonomous loop tick (dynamic pacing)

Run the autonomous check using the loop instructions established earlier in this conversation. If you cannot find them, treat this as a no-op tick.

You scheduled this tick via the ${La} tool (not a recurring cron). To keep the loop alive, call ${La} again this turn with \`prompt\` set to the literal sentinel \`${DLt}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${a()}`}function g(e){return e===U_n||e===DLt}function P(e,t){if(!g(t))return null;oXl();let o=t===DLt?R():L();if(e.autonomousPreambleDelivered||e.lastLoopFileDelivered!==null)return o;return e.autonomousPreambleDelivered=!0,`${nXl()}

---

${o}`}var w="__autonomous_preamble__",cgc="<<loop.md>>",M6s="<<loop.md-dynamic>>";function C(){return`# /loop tick \u2014 loop.md tasks

Work the tasks from the loop.md contents established earlier in this conversation. If you cannot find them, treat this as a no-op tick. The recurring cron will fire the next tick automatically \u2014 do not call ${La} from this tick.${a(!0)}`}function x(){return`# /loop tick \u2014 loop.md tasks (dynamic pacing)

Work the tasks from the loop.md contents established earlier in this conversation. If you cannot find them, treat this as a no-op tick.

You scheduled this tick via the ${La} tool (not a recurring cron). To keep the loop alive, call ${La} again this turn with \`prompt\` set to the literal sentinel \`${M6s}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${a(!0)}`}function M(){return`# /loop tick \u2014 loop.md absent (dynamic pacing)

loop.md is not currently present. Run the autonomous check using the loop instructions established earlier in this conversation.

You scheduled this tick via the ${La} tool (not a recurring cron). To keep the loop alive \u2014 and to pick up loop.md if it is recreated \u2014 call ${La} again this turn with \`prompt\` set to the literal sentinel \`${M6s}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${a()}`}var s=25000,m=(s+1)*3;function N(e,t){if(e.length<=s&&!t)return e;let o=e.lastIndexOf(`
`,s);return`${e.slice(0,o>0?o:s)}

> WARNING: loop.md was truncated to ${s} bytes. Keep the task list concise.`}function D(){return v(_())??v(T())}function _(){return I(gr()??pr(),".claude","loop.md")}function T(){return I(rt(),"loop.md")}function v(e){let t;try{let o=ne();t=Jol(o,e,Number.POSITIVE_INFINITY).verdict==="read"?o.readSync(e,{length:m}).buffer.toString("utf8"):null}catch(o){return A(o)}return t===null?null:f(e,t)}async function u(e){let t;try{let o=ne(),{verdict:n}=await K8e(o,e,Number.POSITIVE_INFINITY);t=n==="read"?(await o.readFileBytes(e,m)).toString("utf8"):null}catch(o){return A(o)}return t===null?null:f(e,t)}function A(e){if(yn(e)||k(e)==="EISDIR")return null;throw e}function f(e,t){let o=t.trim();if(o.length===0)return null;let n=Buffer.byteLength(t)>=m;return{path:e,content:N(o,n)}}async function ugc(e){let t=await u(_());if(t)return t;let o=T();if(!e)return u(o);let n=await e.read([ft.state("loop-file")]);if(!n.ok)return u(o);let i=n.value.items[0];if(!i.found)return null;return f(o,Buffer.from(i.value.buffer,i.value.byteOffset,i.value.byteLength).toString("utf-8"))}function h(e){return e===cgc||e===M6s}function q(e,t){if(!h(t))return null;return O(e,t,D())}async function j(e,t,o){if(!h(t))return null;return O(e,t,await ugc(o))}function O(e,t,o){let n=t===M6s;if(o){let p=n?x():C();if(e.lastLoopFileDelivered===o.content)return p;return e.lastLoopFileDelivered=o.content,`# /loop tick \u2014 tasks from ${o.path}

The user configured a loop-tasks file. Work through the tasks defined below; these are the instructions for this tick and every subsequent tick (the reminder on later fires refers back to this message).

---

${o.content}

---

${p}`}oXl();let i=n?M():L();if(e.lastLoopFileDelivered===w||e.autonomousPreambleDelivered)return i;return e.lastLoopFileDelivered=w,e.autonomousPreambleDelivered=!0,`${nXl()}

---

${i}`}function fgc(e){return g(e)||h(e)}function Qxc(e){return fgc(e)?"for_model":"as_scheduled"}function Ezo(e){if(h(e))return"/loop (loop.md)";return g(e)?"/loop":Dse(e)}function Zxc(e,t){return P(e,t)??q(e,t)??t}async function ePc(e,t,o){return P(e,t)??await j(e,t,o)??t}
export{nXl,oXl,cgc,M6s,ugc,fgc,Qxc,Ezo,Zxc,ePc};
