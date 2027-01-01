import fs from 'node:fs'
import { build, decide } from './search.mjs'
import { current, loadDocs, repos } from './sources.mjs'

const env = process.env
const repo = env.GITHUB_REPOSITORY.split('/')[1]
const event = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8'))
const number = event.discussion?.number
const smoke = env.GITHUB_EVENT_NAME === 'workflow_dispatch'

async function graphql(query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { authorization: 'Bearer ' + env.GH_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables })
  })
  if (!res.ok) throw Error('GitHub HTTP ' + res.status)
  const result = await res.json()
  if (result.errors || !result.data) throw Error('GitHub query failed')
  return result.data
}

function report(status) {
  const ref = Number.isSafeInteger(number) ? '[Discussion #' + number + '](https://github.com/tubatek/' + repo + '/discussions/' + number + ')' : ''
  fs.appendFileSync(env.GITHUB_STEP_SUMMARY, '### ' + status + '\n\n' + ref + '\n')
  fs.appendFileSync(env.GITHUB_OUTPUT, 'review=' + status.startsWith('Review') + '\n')
}

async function read() {
  const {repository:r} = await graphql(
    'query($repo:String!,$n:Int!){repository(owner:"tubatek",name:$repo){visibility nameWithOwner discussion(number:$n){id number title body updatedAt closed locked isAnswered category{name} author{__typename login} comments(first:1){totalCount}}}}',
    {repo, n:number})
  if (r.visibility !== 'PUBLIC' || r.nameWithOwner !== env.GITHUB_REPOSITORY ||
      r.discussion.id !== event.discussion.node_id) throw Error('Unexpected target')
  return r.discussion
}

// Count new topics conservatively, including unanswered topics, across all four repositories.
async function volume() {
  const query = repos.map((name,i) => 'r'+i+':repository(owner:"tubatek",name:"'+name+'"){visibility discussions(first:7,orderBy:{field:CREATED_AT,direction:DESC}){nodes{createdAt}}}').join(' ')
  const results = Object.values(await graphql('{'+query+'}'))
  if (results.length !== repos.length || results.some(r=>r?.visibility !== 'PUBLIC')) throw Error('Missing public source')
  return results.flatMap(r=>r.discussions.nodes).filter(d=>Date.parse(d.createdAt)>Date.now()-86400000).length
}

async function run() {
  if (!repos.includes(repo) || env.GITHUB_REPOSITORY !== 'tubatek/'+repo ||
      event.repository.private !== false || env.GITHUB_REF !== 'refs/heads/main') throw Error('Invalid scope')
  if (smoke) {
    await volume()
    const index = build(loadDocs())
    console.log('Public documents:',index.docs.length)
    if (!repos.every(name=>index.docs.some(d=>d.repo===name))) throw Error('Incomplete index')
    return report('Read-only check passed')
  }
  if (!Number.isSafeInteger(number) || event.action !== 'created' || event.sender.type !== 'User') return
  if (env.GITHUB_EVENT_NAME === 'discussion_comment') return report('Review follow-up')
  if (env.GITHUB_EVENT_NAME !== 'discussion' || env.GITHUB_RUN_ATTEMPT !== '1') return report('Review manually')
  const d = await read()
  if (d.closed || d.locked || d.isAnswered || d.category.name === 'Announcements') return report('Skipped')
  if (d.title !== event.discussion.title || (d.body||'') !== (event.discussion.body||'') ||
      d.comments.totalCount || d.author?.login !== event.sender.login ||
      !['Q&A','General'].includes(d.category.name) || (await volume()) > 6) return report('Review manually')
  const result = decide(build(loadDocs()),repo,d)
  if (!result || current(result.doc.name) !== result.doc.sha ||
      JSON.stringify(await read()) !== JSON.stringify(d)) return report('Review manually')
  const posted = await graphql('mutation($id:ID!,$body:String!){addDiscussionComment(input:{discussionId:$id,body:$body}){comment{id}}}',{id:d.id,body:result.body})
  if (!posted.addDiscussionComment?.comment?.id) throw Error('Unconfirmed reply')
  report('Answered from public documentation')
}
try { await run() } catch {
  report('Review manually — check failed')
  process.exitCode = 1
}
