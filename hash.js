// Uso: node hash.js MI_NUEVA_CLAVE  -> imprime el valor para la variable APP_PASS_HASH
const c=require('crypto'),s=c.randomBytes(16);console.log(s.toString('hex')+':'+c.scryptSync(process.argv[2],s,64).toString('hex'));
