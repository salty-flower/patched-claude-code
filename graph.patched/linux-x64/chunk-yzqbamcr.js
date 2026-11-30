// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{py,Vwe}from"./chunk-1pzcrk77.js";import{bi}from"./chunk-3gcbfy7q.js";import{X6t}from"./chunk-jmxvpqmz.js";import{basename as l,dirname as t}from"path";function JPr(e){return`pr-${e}`}function vgn(e){return X6t(e)}function QPr(e){return[vgn(e)]}function dIe(e){let r=Vwe(e);return r===null?null:{checkout:r,home:X6t(r)}}function u(e){let r=/\d+$/.exec(e)?.[0];return r!==void 0&&e===JPr(Number(r))}function n(e,r){for(let o=e;;o=t(o)){if(o===r||u(l(o))&&Vwe(o)!==null)return!0;if(t(o)===o)return!1}}function QMl(e){let r=bi(),o=r?.hookBased===!0&&u(r.worktreeName)?py(r.worktreePath)??r.worktreePath:null;return n(py(e)??e,o)||n(e,o)}
export{JPr,vgn,QPr,dIe,QMl};
