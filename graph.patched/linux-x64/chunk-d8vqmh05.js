// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var mbe=/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/,n=/^0+$/;var t=["-z","-m","--raw","--no-abbrev","--no-renames","--no-ext-diff","--diff-filter=AMT","--ignore-submodules=none"],s=["-c","log.showRoot=true","-c","log.diffMerges=separate","-c","log.follow=false","-c","log.showSignature=false","log","--format=",...t],o=["diff-tree","--stdin","--always","--parents","--root","-r",...t];function jAd(e){return!n.test(e)}
export{mbe,jAd};
