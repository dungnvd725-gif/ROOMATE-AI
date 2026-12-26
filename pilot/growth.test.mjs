import assert from 'node:assert/strict'
import {overview} from './lib/admin.js'
const now=Date.parse('2027-01-12T00:01:04+07:00'),day=86400000
const user=id=>({id,p:{area:0,budget:2,sleep:0,bio:'Thử',extra:{housing:'seeking',answers:{quiet:1,expenses:1,chores:1}}},sent:[],blocked:[],messages:[],usage:{},joinedAt:now-8*day})
const a=user('a'),b=user('b'),c=user('c')
a.usage={'2027-01-05':{hours:{8:3}},'2027-01-11':{hours:{8:1,23:2}}}
a.lastSeen=now-65000
a.sent=['b']
a.activity={b:{started:now-3*day,days:{},sent:1,matched:0}}
b.p.bio='  '
b.lastSeen=now-300000
b.joinedAt=now-7*day
b.usage={'2027-01-05':{hours:{8:1}}}
c.paused=true
c.joinedAt=now
const invoke=(users,q)=>overview(users,a,q,now,ok=>assert(ok))
const data=invoke([a,b,c],{period:30}),g=data.growth
assert.equal(data.s.today,'2027-01-12')
assert.deepEqual(g.recent,[1,2])
assert.deepEqual(g.pending,[0,0,1])
assert.equal(g.visible,2)
assert.equal(g.complete,1)
assert.equal(g.hourPeople[8],2)
assert.equal(g.hourPeople[23],1)
assert.deepEqual(g.cohorts.map(x=>[x.eligible,x.returned,x.waiting]),[[2,1,1],[1,1,2],[0,0,3]])
const past=invoke([a,b,c],{from:'2027-01-04',until:'2027-01-04'})
assert.equal(past.growth.cohorts[1].returned,1)
assert.equal(past.growth.hourPeople[8],0)
assert.equal(invoke([],{period:1}).growth.visible,0)
console.log('GROWTH_OK')

a.usage['2027-01-05'].features={profile:3,inbox:1,message:2}
a.usage['2027-01-11'].features={profile:1,district:1,map:1}
a.usage['2027-01-11'].search=1
a.activity.b.days['2027-01-11']={sent:1}
b.usage['2027-01-05'].features={profile:5}
const sample=invoke([a,b,c],{period:30})
assert.deepEqual(sample.usage.overlap,[1,1,1,1])
assert.deepEqual(sample.usage.features.profile,{people:2,events:9})
assert.equal(sample.usage.repeats.profile,1)
const single=invoke([a,b,c],{from:'2027-01-05',until:'2027-01-05'})
assert.equal(single.usage.repeats.profile||0,0)
assert.deepEqual(single.usage.overlap,[0,0,1,0])
assert.deepEqual(invoke([],{period:1}).usage.overlap,[0,0,0,0])
