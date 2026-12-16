// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{v}from"./chunk-942w3q9z.js";import{homedir as i}from"os";import{join as o}from"path";function S_a(){if(v()==="windows"&&r.APPDATA)return o(r.APPDATA,"gcloud");return o(i(),".config","gcloud")}function kVr(){return r.CLOUDSDK_CONFIG||S_a()}
export{S_a,kVr};
