// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$ye}from"./chunk-a47n0g33.js";import{ht,zt}from"./chunk-v1kyay09.js";import{jz}from"./chunk-hafrkqe9.js";import{PWn}from"./chunk-sxgn11rr.js";var u=new Set(["pdf"]);function ebi(e){let t=/^(\d{1,9})(?:\s*(-)\s*(\d{1,9})?)?$/.exec(e.trim());if(!t)return null;let[,r,s,a]=t,o=Number(r),i=a?Number(a):s?1/0:o;if(o<1||i<o)return null;return{firstPage:o,lastPage:i}}var d=["claude-3-opus","claude-3-sonnet","claude-3-haiku"];function RWn(e){return!$ye(e??ht(),d)}function Znt(e){let t=e.startsWith(".")?e.slice(1):e;return u.has(t.toLowerCase())}var h="tengu_jaunty_willow";function Jus(){return zt(h,!1)===!0}var n=`
- Do NOT re-read a file you just edited to verify \u2014 Edit/Write would have errored if the change failed, and the harness tracks file state for you.`,tbi=" (file state is current in your context \u2014 no need to Read it back)",p="File unchanged since last read. The content from the earlier Read tool_result in this conversation is still current \u2014 refer to that instead of re-reading.",c="Wasted call \u2014 file unchanged since your last Read. Refer to that earlier tool_result instead.",f="<system-reminder>This file is already in your context";function xWn(e){return e.startsWith(p)||e.startsWith(c)||e.startsWith(f)}var Dqt="[Truncated: PARTIAL view \u2014 ",gIt=2000,dGd="Read a file from the local filesystem.",Bsr="- Results are returned using cat -n format, with line numbers starting at 1",cGd=`${Bsr}. Each line is the line number, a single separator (a tab or \`:\`), then the verbatim file content (including any leading whitespace).`,l="- When you already know which part of the file you need, only read that part. This can be important for larger files.";function uGd(e,t,r,s=!1){let a=PWn()?`
- This session has a safety setting for images: an image that a tool refuses (it may say that image decoding is turned off) or that the API rejects is unsafe to parse here. Run no script or command on it: no opening, converting, resizing or OCR, whatever is installed. Say that it cannot be viewed and go on. An SVG may be read as text, and other images can still be read.`:"";if(jz({model:e,leanPrompt:r}))return`Reads a file from the local filesystem.

- \`file_path\` must be an absolute path.
- Reads up to ${gIt} lines by default.
${l}
${t}
- Reads images (PNG, JPG, \u2026) and presents them visually.${!RWn(e)?"":s?' Reads PDFs: with no `pages`, a PDF of up to 10 pages comes whole and a longer one comes as the text of all its pages; `pages` (e.g. "1-5", max 20 pages/request) returns those pages as pictures.':' Reads PDFs via the `pages` parameter (e.g. "1-5", max 20 pages/request; required for PDFs over 10 pages).'} Reads Jupyter notebooks (.ipynb) as cells with outputs.
- Reading a directory, a missing file, or an empty file returns an error or system reminder rather than content.${n}${a}`;return`Reads a file from the local filesystem. You can access any file directly by using this tool.
Assume this tool is able to read all files on the machine. If the User provides a path to a file assume that path is valid. It is okay to read a file that does not exist; an error will be returned.

Usage:
- The file_path parameter must be an absolute path, not a relative path
- By default, it reads up to ${gIt} lines starting from the beginning of the file
${l}
${t}
- This tool allows Claude Code to read images (eg PNG, JPG, etc). When reading an image file the contents are presented visually as Claude Code is a multimodal LLM.${!RWn(e)?"":s?`
- This tool can read PDF files (.pdf). Without the pages parameter, a PDF of up to 10 pages comes whole, and a longer PDF comes as the text of all its pages. Use the pages parameter to see specific pages as pictures (e.g., pages: "1-5"). Maximum 20 pages per request.`:`
- This tool can read PDF files (.pdf). For large PDFs (more than 10 pages), you MUST provide the pages parameter to read specific page ranges (e.g., pages: "1-5"). Reading a large PDF without the pages parameter will fail. Maximum 20 pages per request.`}
- This tool can read Jupyter notebooks (.ipynb files) and returns all cells with their outputs, combining code, text, and visualizations.
- This tool can only read files, not directories. To list files in a directory, use the registered shell tool.
- You will regularly be asked to read screenshots. If the user provides a path to a screenshot, ALWAYS use this tool to view the file at the path. This tool will work with all temporary file paths.
- If you read a file that exists but has empty contents you will receive a system reminder warning in place of file contents.${n}${a}`}
export{ebi,RWn,Znt,Jus,tbi,xWn,Dqt,gIt,dGd,Bsr,cGd,uGd};
