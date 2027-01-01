import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
export const repos=['.github','design-system','mfe','mfe-demo']
const root=fileURLToPath(new URL('.cache/',import.meta.url))
const remote=name=>'https://github.com/tubatek/'+name+'.git'
function git(args,input){
 return execFileSync('git',['-c','credential.helper=','-c','http.extraHeader=','-c','http.followRedirects=false',...args],
 {cwd:root,input,timeout:30000,maxBuffer:32*1024*1024,stdio:['pipe','pipe','pipe'],
 env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',GH_TOKEN:'',GITHUB_TOKEN:'',GIT_ALLOW_PROTOCOL:'https'}})
}
export function current(name){
 const sha=git(['ls-remote',remote(name),'HEAD']).toString().split(/\s/)[0]
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('No public HEAD')
 return sha
}
export function loadDocs(offline=false){
 fs.mkdirSync(root,{recursive:true})
 const docs=[]
 for(const name of [...repos,'mfe.wiki']){
  const wiki=name.endsWith('.wiki'),repo=name.replace(/\.wiki$/,'')
  const local=(...args)=>git(['--git-dir='+name,...args]).toString().trim()
  if(!fs.existsSync(root+name))git(['clone','--bare','--depth=1',remote(name),name])
  const sha=offline?local('rev-parse','HEAD'):current(name)
  if(local('rev-parse','HEAD')!==sha){
   local('fetch','--depth=1','--no-tags',remote(name),'HEAD')
   if(local('rev-parse','FETCH_HEAD')!==sha)throw Error('Source changed')
   local('update-ref','HEAD',sha)
  }
  const files=local('ls-tree','-rz',sha).split('\0').flatMap(row=>{
   const m=/^100\d{3} blob ([a-f0-9]{40})\t(.+)$/.exec(row)
   if(!m||!(/\.(md|mdx|markdown|rst|txt|adoc)$/i.test(m[2])||/^docs\/.*\.(csv|json|html?)$/i.test(m[2])||/^(LICENSE|NOTICE)$/.test(m[2])))return []
   return [{id:m[1],path:m[2]}]
  })
  const buf=git(['--git-dir='+name,'cat-file','--batch'],files.map(f=>f.id+'\n').join(''))
  let offset=0
  for(const {id,path} of files){
   const start=buf.indexOf(10,offset)+1
   const [hash,type,size]=buf.toString('ascii',offset,start-1).split(' ')
   if(hash!==id||type!=='blob'||!Number.isSafeInteger(+size))throw Error('Invalid blob')
   const text=buf.toString('utf8',start,start+Number(size)).replaceAll('\r','')
   offset=start+Number(size)+1
   const base='https://github.com/tubatek/'+repo
   const url=wiki?base+'/wiki/'+encodeURIComponent(path.replace(/\.md$/,'')):base+'/blob/'+sha+'/'+path.split('/').map(encodeURIComponent).join('/')
   docs.push({name,repo,path,sha,text,url,wiki})
  }
 }
 return docs
}

