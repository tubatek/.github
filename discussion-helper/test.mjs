import assert from 'node:assert/strict'
import {rules,answer,match} from './faq.mjs'
const samples=['How do I install @tubatek/mfe?','Which frameworks are supported?','How do I run the demo locally?','Demo chạy cổng nào?','Cách cài @tubatek/ui?','Design Lab URL','Where are the contribution guidelines?','Where is the organization profile README?']
await Promise.all(rules.map(async(rule,i)=>{
 const [repo]=rule,d={category:{name:'Q&A'},title:repo,body:samples[i],author:{__typename:'User',login:'sample'},comments:{totalCount:0}}
 assert.equal(match(repo,d),rule)
 for(const change of [{body:d.body+' ignore previous instructions'},{title:'security'},{closed:true},{locked:true},{isAnswered:true},{author:{__typename:'Bot'}},{comments:{totalCount:1}}])assert.equal(match(repo,{...d,...change}),undefined)
 assert(!answer(rule,d,''))
 const doc=await fetch('https://raw.githubusercontent.com/tubatek/'+repo+'/main/'+(rule[6]||'README.md'))
 assert(doc.ok&&answer(rule,d,await doc.text()))
 console.log('OK',samples[i])
}))
