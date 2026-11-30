// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function $n(e){return e?.type==="system"&&e.subtype==="compact_boundary"}function Let(e){return $n(e)&&e.compactMetadata?.durationMs===0&&e.compactMetadata.preservedMessages?.anchorUuid===e.uuid}function ZFs(e){let t=e.filter($n);return t.some((s)=>!Let(s))||t.length>0&&e.some((s)=>s.type==="user"&&s.isCompactSummary===!0)}function Ywn(e){if(e.type==="user")return e.replacesSpan===!0;return!1}function DMe(e){for(let t=e.length-1;t>=0;t--){let s=e[t];if(s&&$n(s))return t}return-1}var CNo="Loaded from the session's last compaction, so the messages it summarized aren't here.";function RNo(e){let t=DMe(e),s=e[t];if(!s||!$n(s))return!1;let r=s.compactMetadata?.preservedMessages?.uuids,o=new Set(Array.isArray(r)?r:[]);return e.slice(0,t).every((a)=>o.has(a.uuid))}function mr(e,t){let s=DMe(e);return s===-1?e:e.slice(s)}
export{$n,Let,ZFs,Ywn,DMe,CNo,RNo,mr};
