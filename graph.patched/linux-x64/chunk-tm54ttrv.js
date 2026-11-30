// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{it}from"./chunk-hjax8dv6.js";import{Fo,bs}from"./chunk-kpsx6rkm.js";import{b,mn}from"./chunk-8wjf2a0h.js";import{mOe}from"./chunk-zyt45yt2.js";import{ct,St,w}from"./chunk-6bm6jz2w.js";import{rt}from"./chunk-8q1xh8ej.js";import{s}from"./chunk-xc5r471z.js";import{se}from"./chunk-625sh1p3.js";import{a}from"./chunk-maknrb5e.js";import{vgt,pca,il,a9t,xgt,Pgt}from"./chunk-xv20h9sv.js";import{lc}from"./chunk-hsmpnmvm.js";import{KEe}from"./chunk-x8vm5pmr.js";import{sA}from"./chunk-njrhrcyb.js";import{wsn}from"./chunk-854rfs1s.js";import{KE}from"./chunk-we9z2j64.js";import{sx}from"./chunk-09h493g5.js";import{Aa}from"./chunk-jssqhd4g.js";import{z4}from"./chunk-p4xmbbkd.js";import{rs}from"./chunk-ctwcmwxv.js";import{_t}from"./chunk-5wansapc.js";import{join as L}from"path";var y=_t("./loopAutonomousPreamble-07qcyhv4.md.embedded.txt");var k=_t("./loopAutonomousPreamblePersistent-3zqtkrvg.md.embedded.txt");function c(){if(s.CLAUDE_CODE_LOOP_PERSISTENT)return!0;return w("tengu_kairos_loop_persistent",!1)}function J9a(){let e=c()?k:y,t=wsn({forCloudSession:Boolean(s.CLAUDE_CODE_REMOTE)});return t?`${e.trimEnd()}

${t}
`:e}function Q9a(){a("tengu_kairos_loop_persistent_activated",{variant:c()})}function l(e=!1){if(!KEe())return"";let o=!e&&c()?"newly blocked on a decision you won't make alone, you're ending the loop":"newly blocked on a decision you won't make alone, third straight tick with nothing to do, you're ending the loop";return`

Use ${sx} when the loop can't move further without the user, or when something landed that they'd want to act on now: ${o}, or a major update arrived (CI went red, a review changes the plan). Progress you made yourself isn't a trigger \u2014 the transcript covers that. One ping per state, not per tick.`}function P(){return`# Autonomous loop tick

Run the autonomous check using the loop instructions established earlier in this conversation. If you cannot find them, treat this as a no-op tick. The recurring cron will fire the next tick automatically \u2014 do not call ${il} from this tick.${l()}`}function d(){let e=ct(),t=z4(St(e),e),o=sA(),n=o?`send a brief status update for this tick via ${lc}`:"write a brief status update for this tick",i=t?`Immediately before re-arming, ${n}.`:`After re-arming, ${n}.`;return`

If a ${rs} is armed (check ${KE}), keep \`delaySeconds\` at 1200\u20131800s \u2014 the ${rs} is the wake signal and this is only the fallback heartbeat. If you were woken by a \`<task-notification>\`, handle the event before deciding whether to re-arm. ${i} ${Pgt({preArmStatus:t,briefMode:o})} To stop the loop, call ${il} with \`stop: true\` and ${Aa} the monitor (use ${KE} to find its task ID if no longer in context).`}function R(){return`# Autonomous loop tick (dynamic pacing)

Run the autonomous check using the loop instructions established earlier in this conversation. If you cannot find them, treat this as a no-op tick.

You scheduled this tick via the ${il} tool (not a recurring cron). To keep the loop alive, call ${il} again this turn with \`prompt\` set to the literal sentinel \`${xgt}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${l()}`}function g(e){return e===a9t||e===xgt}function _(e,t){if(!g(t))return null;Q9a();let o=t===xgt?R():P();if(e.autonomousPreambleDelivered||e.lastLoopFileDelivered!==null)return o;return e.autonomousPreambleDelivered=!0,`${J9a()}

---

${o}`}var v="__autonomous_preamble__",iad="<<loop.md>>",Lis="<<loop.md-dynamic>>";function C(){return`# /loop tick \u2014 loop.md tasks

Work the tasks from the loop.md contents established earlier in this conversation. If you cannot find them, treat this as a no-op tick. The recurring cron will fire the next tick automatically \u2014 do not call ${il} from this tick.${l(!0)}`}function x(){return`# /loop tick \u2014 loop.md tasks (dynamic pacing)

Work the tasks from the loop.md contents established earlier in this conversation. If you cannot find them, treat this as a no-op tick.

You scheduled this tick via the ${il} tool (not a recurring cron). To keep the loop alive, call ${il} again this turn with \`prompt\` set to the literal sentinel \`${Lis}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${l(!0)}`}function M(){return`# /loop tick \u2014 loop.md absent (dynamic pacing)

loop.md is not currently present. Run the autonomous check using the loop instructions established earlier in this conversation.

You scheduled this tick via the ${il} tool (not a recurring cron). To keep the loop alive \u2014 and to pick up loop.md if it is recreated \u2014 call ${il} again this turn with \`prompt\` set to the literal sentinel \`${Lis}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${l()}`}var r=25000,m=(r+1)*3;function N(e,t){if(e.length<=r&&!t)return e;let o=e.lastIndexOf(`
`,r);return`${e.slice(0,o>0?o:r)}

> WARNING: loop.md was truncated to ${r} bytes. Keep the task list concise.`}function D(){return I(S())??I(T())}function S(){return L(bs()??Fo(),".claude","loop.md")}function T(){return L(rt(),"loop.md")}function I(e){let t;try{let o=se();t=pca(o,e,Number.POSITIVE_INFINITY).verdict==="read"?o.readSync(e,{length:m}).buffer.toString("utf8"):null}catch(o){return A(o)}return t===null?null:f(e,t)}async function u(e){let t;try{let o=se(),{verdict:n}=await vgt(o,e,Number.POSITIVE_INFINITY);t=n==="read"?(await o.readFileBytes(e,m)).toString("utf8"):null}catch(o){return A(o)}return t===null?null:f(e,t)}function A(e){if(mn(e)||b(e)==="EISDIR")return null;throw e}function f(e,t){let o=t.trim();if(o.length===0)return null;let n=Buffer.byteLength(t)>=m;return{path:e,content:N(o,n)}}async function aad(e){let t=await u(S());if(t)return t;let o=T();if(!e)return u(o);let n=await e.read([it.state("loop-file")]);if(!n.ok)return u(o);let i=n.value.items[0];if(!i.found)return null;return f(o,Buffer.from(i.value.buffer,i.value.byteOffset,i.value.byteLength).toString("utf-8"))}function h(e){return e===iad||e===Lis}function q(e,t){if(!h(t))return null;return O(e,t,D())}async function j(e,t,o){if(!h(t))return null;return O(e,t,await aad(o))}function O(e,t,o){let n=t===Lis;if(o){let p=n?x():C();if(e.lastLoopFileDelivered===o.content)return p;return e.lastLoopFileDelivered=o.content,`# /loop tick \u2014 tasks from ${o.path}

The user configured a loop-tasks file. Work through the tasks defined below; these are the instructions for this tick and every subsequent tick (the reminder on later fires refers back to this message).

---

${o.content}

---

${p}`}Q9a();let i=n?M():P();if(e.lastLoopFileDelivered===v||e.autonomousPreambleDelivered)return i;return e.lastLoopFileDelivered=v,e.autonomousPreambleDelivered=!0,`${J9a()}

---

${i}`}function MSd(e){return g(e)||h(e)}function Nso(e){if(h(e))return"/loop (loop.md)";return g(e)?"/loop":mOe(e)}function DSd(e,t){return _(e,t)??q(e,t)??t}async function LSd(e,t,o){return _(e,t)??await j(e,t,o)??t}
export{J9a,Q9a,iad,Lis,aad,MSd,Nso,DSd,LSd};
