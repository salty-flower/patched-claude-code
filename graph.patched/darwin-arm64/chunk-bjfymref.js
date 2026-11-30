// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{re}from"./chunk-j80pkvtw.js";function Y$l(e){let n={...e,consumed:!1};return re().pipelineReplyOrigins.set(e.expectedToolUseId,n),n}function X$l(e,n,t){let i=t===void 0?void 0:re().pipelineReplyOrigins.get(t);if(i===void 0||i.consumed||i.slug!==e||i.threadId!==n)return!1;return i.consumed=!0,!0}function J$l(e){return e!==void 0&&re().pipelineReplyOrigins.has(e)}function aMr(e,n){return re().autoReact.chainToolUseIds.set(e,n),e}function lMr(e){let n=re();n.autoReact.chainToolUseIds.delete(e),n.askClassFirstWords.delete(e),n.publishCommentCards.delete(e)}function Q$l(e,n){return e!==void 0&&re().autoReact.chainToolUseIds.get(e)===n}function Z$l(e){let n=re().pipelineReplyOrigins;if(n.get(e.expectedToolUseId)===e)n.delete(e.expectedToolUseId)}
export{Y$l,X$l,J$l,aMr,lMr,Q$l,Z$l};
