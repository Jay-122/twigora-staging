import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){try{return n(s,c)}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!s.startsWith('.')) throw e;if(s.endsWith('.js'))return n(s.slice(0,-3)+'.ts',c);if(!/\.[mc]?tsx?$/.test(s))return n(s+'.ts',c);throw e;}}});
