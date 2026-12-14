import { spawn } from 'node:child_process';
const api=spawn(process.execPath,['--watch','apps/api/src/runtime/node.ts'],{stdio:'inherit',env:{...process.env,HOTEL_DEV:'1'}});
const web=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts'],{stdio:'inherit'});
function stop(){api.kill();web.kill();}
api.on('exit',code=>{web.kill();process.exitCode=code??1;});
web.on('exit',code=>{api.kill();process.exitCode=code??1;});
process.on('SIGINT',stop);process.on('SIGTERM',stop);
