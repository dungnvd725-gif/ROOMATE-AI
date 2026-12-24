import {readFileSync} from 'node:fs'
import {openBackup} from './lib/daily.js'
try{
 const doc=openBackup(readFileSync(process.argv[2]))
 console.log('Verified',doc.at,doc.rows.length,'objects')
}catch{console.error('Verification failed');process.exitCode=1}
