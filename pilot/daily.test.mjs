import {test} from 'node:test'
import assert from 'node:assert/strict'
import {snapshot,seal,openBackup} from './lib/daily.js'
import {randomBytes} from 'node:crypto'
test('encrypted daily snapshot',()=>{
 process.env.RM_BACKUP_KEY_V1=randomBytes(32).toString('hex')
 const user={id:'id',login:'user',p:{photo:'sample'},key:'test',salt:'test',session:'excluded',album:'album'}
 const rows=[{name:'pilot-v1.json',body:JSON.stringify([user])},{name:'album',body:'[]'},{name:'pilot-v1.json.operator.json',body:'{}'}]
 assert.throws(()=>snapshot(rows.slice(0,1)))
 const doc=snapshot(rows)
 assert.equal(doc.rows.length,2)
 assert.equal(JSON.stringify(doc).includes('excluded'),false)
 const b=seal(doc)
 assert.deepEqual(openBackup(b),doc)
 b[29]^=1
 assert.throws(()=>openBackup(b))
})