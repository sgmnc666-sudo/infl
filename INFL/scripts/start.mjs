import {spawn} from 'node:child_process';
import {prepareStandalone} from './standalone-assets.mjs';
const env={...process.env};
for(let i=2;i<process.argv.length;i++){
  const arg=process.argv[i];
  if(arg==='--port'||arg==='-p')env.PORT=process.argv[++i];
  else if(arg==='--hostname'||arg==='-H')env.HOSTNAME=process.argv[++i];
  else throw new Error('Unsupported start option: '+arg);
}
const child=spawn(process.execPath,[prepareStandalone()],{env,stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('exit',code=>process.exit(code??0));
