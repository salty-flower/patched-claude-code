// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{Vh}from"./chunk-e1j9x5ga.js";import{an,Se,j}from"./chunk-h79psxmv.js";j();var Vy=an(null);function hl(){return Se(Vy)!==null}function ps(r){let t=k(3),o=Se(Vy),n;if(t[0]!==o||t[1]!==r)n=o?{rows:o.rows,columns:o.columns}:r,t[0]=o,t[1]=r,t[2]=n;else n=t[2];return n}function PE(){return Se(Vy)?.scrollViewport??null}function ZRe(){return Se(Vy)?.claimScrollBox??null}j();function Ge(){let r=Se(Vh);if(!r)throw Error("useTerminalSize must be used within an Ink App component");return r}
export{Vy,hl,ps,PE,ZRe,Ge};
