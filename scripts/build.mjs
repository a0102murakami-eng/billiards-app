import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('public',{recursive:true});
for(const file of ['index.html','style.css','script.js','data.js','invite.js'])await copyFile(file,'public/'+file);

import {build} from 'esbuild';
await build({entryPoints:['auth-client.mjs'],bundle:true,format:'esm',target:'es2022',outfile:'public/auth-client.js',minify:true,legalComments:'eof'});
