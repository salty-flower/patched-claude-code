// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{oe}from"./chunk-c2vd9y8r.js";function LNl(e){let n={...e,consumed:!1};return oe().pipelineReplyOrigins.set(e.expectedToolUseId,n),n}function HNl(e,n,t){let i=t===void 0?void 0:oe().pipelineReplyOrigins.get(t);if(i===void 0||i.consumed||i.slug!==e||i.threadId!==n)return!1;return i.consumed=!0,!0}function NNl(e){return e!==void 0&&oe().pipelineReplyOrigins.has(e)}function eIo(e,n){return oe().autoReact.chainToolUseIds.set(e,n),e}function tIo(e){let n=oe();n.autoReact.chainToolUseIds.delete(e),n.askClassFirstWords.delete(e),n.publishCommentCards.delete(e)}function FNl(e,n){return e!==void 0&&oe().autoReact.chainToolUseIds.get(e)===n}function $Nl(e){let n=oe().pipelineReplyOrigins;if(n.get(e.expectedToolUseId)===e)n.delete(e.expectedToolUseId)}
export{LNl,HNl,NNl,eIo,tIo,FNl,$Nl};
