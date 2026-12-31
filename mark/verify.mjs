import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import evidence from './samples.mjs'
import {run} from './test.mjs'
const work=process.env.MARK_WORK
if(!work)throw Error('Set MARK_WORK to the private work directory')
const read=file=>readFileSync(resolve(work,file))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const build=JSON.parse(read('build.json'))
assert.equal(hash(read('contacts.json')),build.table)
assert.equal(hash(read('Senketsu-09-marks.html')),build.variant)
assert.equal(build.variant,'8345a07e8b6b5c539dd6c04792cb57123fce17ae6f9f956014d8e59e06cea27e')
assert.equal(build.table,'12f396d48d793e5590813181b6d001b9c8d30d03fb35bf9a4ffe774a8392d95c')
const numeric=JSON.parse(read('samples.mjs').toString('utf8').split('default ')[1])
assert.deepEqual(numeric,evidence)
assert.deepEqual(run(),JSON.parse(readFileSync(new URL('result.json',import.meta.url))))
console.log('Private build and numeric evidence match the captured revision.')
