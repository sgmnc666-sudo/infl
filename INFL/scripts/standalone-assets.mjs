import {cpSync,existsSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
// Next standalone output does not include public or .next/static.
export function prepareStandalone(){
  const output=resolve('.next/standalone');
  if(!existsSync(resolve(output,'server.js')))throw new Error('Run npm run build first.');
  mkdirSync(resolve(output,'.next'),{recursive:true});
  for(const [src,dest] of [['public','public'],['.next/static','.next/static']]){
    if(existsSync(src))cpSync(src,resolve(output,dest),{recursive:true,force:true});
  }
  return resolve(output,'server.js');
}
