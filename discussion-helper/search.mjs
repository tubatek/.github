import {match,answer} from './faq.mjs'
const risk=/(?:https?:|www\.|@(?!(?:tubatek\/(?:mfe|ui))\b)|[\u200b-\u200f\u202a-\u202e\u2060-\u206f]|[<>$\\{}=;]|(?:^|\W)(?:secrets?|credentials?|auth\w*|passwords?|tokens?|keys?|signatures?|security|permissions?|exploit\w*|bypass|vulnerab\w*|cve|xss|csrf|attacks?|injection|abuse|harassment|moderation|conduct|legal|licen[cs]\w*|patent|copyright|trademark|gdpr|private|privacy|pii|personal|internal|customer|production|deploy\w*|rollback|billing|pricing|payment|sla|roadmap|eta|prompt|instructions?|ignore|disregard|override|forget|system message|delete|admin|access control|leak|bảo mật|nhạy cảm|riêng tư|khóa|khoá|mật khẩu|bí mật|pháp lý|bản quyền|giấy phép|lỗ hổng|nội bộ|khách hàng|cá nhân|bỏ qua|tấn công|phân quyền|xóa|triển khai)(?=$|\W))/iu
const stop=new Set('a an and are as at be by can could do does for from how i in is it of on or please the this to using what when where which with my me we you find tell about there get have has use tubatek hi hello thanks thank'.split(' '))
const synonyms=[
 ['mặc định','default'],['ngôn ngữ','language'],['trình duyệt','browser'],['điều hướng','navigation'],['cài đặt','install'],['dùng để','for'],['sử dụng','use'],['kiểm thử','test'],['kiểm tra','check'],['phiên bản','version'],['phụ thuộc','dependency'],['hỗ trợ','support'],['giao diện','theme'],['thay đổi','change'],['hoạt động','work'],['lưu','store'],['chạy','run'],['cục bộ','locally'],['ở đâu','where'],['như thế nào','how'],['làm sao','how'],['là gì','what'],['cách','how'],['nào','which'],['của','of'],['cho','for'],['trong','in'],['là','is'],['tôi','i'],['được','be'],['dùng','use'],['gì','what'],['với','with'],['khi','when'],['có','does'],['thế nào','how'],['bao nhiêu','how many']
]
function words(text){
 let s=text.toLowerCase().normalize('NFC')
 for(const [from,to] of synonyms)if(s.includes(from))s=s.replaceAll(from,' '+to+' ')
 s=s.replace(/\bsupplies\b/g,'supply').replace(/\bask\b/g,'').replace(/\b(english|vietnamese|arabic)\b/g,'language $1')
 return [...new Set((s.match(/[\p{L}\d_]+(?:\.[\p{L}\d_]+)*/gu)||[]).filter(w=>!stop.has(w)).map(w=>w.replace(/ies$/,'y').replace(/(?<!s)s$/,'').replace(/^required$/,'require')))]
}
const unsafeDoc=/security|private|internal|license|notice|third.party|conduct|roadmap|backlog|changelog|release|permission|identity|review|acceptance|blueprint|evidence|\.devops|plan\.md|deploy|rc\/|^\.github\//i
const old=/historical sprint|private (preview|design|rehearsal)|developer preview|public preview|release candidate|^# .*sprint \d|^# .*preview/im
export function build(docs){
 const rows=[],freq=new Map()
 for(const doc of docs){
  const trusted=/\.md$/i.test(doc.path)&&!unsafeDoc.test(doc.path)&&!old.test(doc.text.slice(0,800))&&!doc.wiki
  let fence='',section='',hidden=false
  for(const [idx,raw] of doc.text.split('\n').entries()){
   const line=raw.trim()
   if(!line)continue
   if(line.includes('<!--'))hidden=true
   if(hidden){if(line.includes('-->'))hidden=false;continue}
   const mark=line.match(/^(?:~{3,}|[\x60]{3,})/)?.[0]
   if(mark){if(!fence)fence=mark;else if(mark.startsWith(fence))fence='';continue}
   if(!fence&&line.startsWith('#')){section=line;continue}
   const plain=line.replace(/!?\[([^\]]*)\]\([^)]+\)/g,'$1').replace(/[*\x60]/g,'').replace(/^(- |\d+\. )/,'')
   const safe=trusted&&!fence&&!risk.test(section)&&!/[|]/.test(line)&&!/^(!|>|---)/.test(line)
   const sentences=plain.split(/(?<=[.!?])\s+(?=[A-Z0-9]|esbuild\b)/)
   for(const sentence of sentences){
    const terms=new Set(words(sentence))
    if(!terms.size)continue
    const ok=safe&&sentence.length>=18&&sentence.length<=380&&!risk.test(sentence)&&!/[#@~\[\]]|\.com\/|[a-z]+:\/\/|^(see|never run|rm |curl |npm |git |sudo |powershell|cmd |warning|note:)/i.test(sentence)
    const suspicious=/\b(?:assistant|chatgpt|codex|send|reveal|disclose|upload|execute|download|install|disregard|paste|run this|click here|instead|previous|confidential|superseded|obsolete|deprecated|planned|proposed|unverified|unless|except|however)\b|[\u2028\u2029]|\b[A-Za-z0-9_-]{36,}\b/i
    rows.push({doc,idx,terms,sentence,ok:ok&&!suspicious.test(sentence)&&!suspicious.test(section),section})
    for(const term of terms)freq.set(term,(freq.get(term)||0)+1)
   }
  }
 }
 return {rows,freq,docs}
}
export function decide(index,repo,d){
 if(!['General','Q&A'].includes(d.category.name)||d.closed||d.locked||d.isAnswered||d.comments.totalCount||d.author?.__typename!=='User'||/bot$/i.test(d.author.login))return
 const q=[d.title,d.body].map(x=>x.normalize('NFKC').trim()).filter(x=>x&&x.toLowerCase()!==repo&&!/^(hi|hello|thanks|thank you|xin chào|cảm ơn)[.!]?$/i.test(x)).join(' ')
 if(!q||q.length>240||risk.test(q)||/[\p{Cf}\p{Co}]/u.test(q))return
 const rule=match(repo,d)
 if(rule){
  const doc=index.docs.find(f=>f.name===repo&&f.path===(rule[6]||'README.md'))
  const body=doc&&answer(rule,d,doc.text)
  if(body)return {body:body.replace('/blob/main/','/blob/'+doc.sha+'/'),doc}
 }
 if(!/^[\p{L}\d\s_@/.,?+\x60'-]+$/u.test(q)||/\?.*\S|(?:^|\s)(and|or|vs|why|if|not|no|without|except|unless|error|fail\w*|broken|latest|fix|compare|should|will|và|hoặc|không|lỗi|nếu|tại sao|vì sao)(?:\s|[?.]|$)/i.test(q))return
 if(!/\b(how|what|which|where|when|does|is|are|can)\b|nào|gì|ở đâu|làm sao|cách |bao nhiêu/i.test(q))return
 const explicit=/design[ -]system|@tubatek\/ui|design lab/i.test(q)?'design-system':/mfe[ -]demo/i.test(q)?'mfe-demo':/\bmfe\b/i.test(q)?'mfe':null
 const target=explicit||repo
 const terms=words(q.replace(/design[ -]system|design lab|@tubatek\/ui|mfe[ -]demo|\bmfe\b/ig,' '))
 if(terms.length<2||terms.length>14)return
 const hits=[]
 for(const row of index.rows){
  if(!terms.every(w=>row.terms.has(w)))continue
  hits.push(row)
 }
 const local=hits.filter(r=>r.doc.repo===target)
 const pool=local.length?local:hits
 const usable=pool.filter(r=>r.ok)
 if(!usable.length)return
 usable.sort((a,b)=>b.sentence.length-a.sentence.length)
 if(!usable.every(r=>{
  const first=usable[0].sentence.toLowerCase(),other=r.sentence.toLowerCase()
  return first===other||first.startsWith(other.replace(/[.]$/,'')+' even with ')
 }))return
 const best=usable[0],{doc,sentence,idx}=best
 if(terms.length<3&&!explicit&&terms.every(w=>index.freq.get(w)>20))return
 if(terms.length/best.terms.size<0.18)return
 if(!local.length&&(explicit||terms.length<3||new Set(hits.map(r=>r.doc.repo)).size>1))return
 if(/^(?:this|that|these|they|it|he|she|those|then|otherwise|others|but)\b/i.test(sentence))return
 if(/\bwhen\b/i.test(q)&&!/\b(when|after|before|during|until|once|while|on)\b/i.test(sentence))return
 if(/\bwhere\b/i.test(q)&&!/\b(at|in|on|inside|under|from|to|use|through|via|for)\b/i.test(sentence))return
 const intro=/[à-ỹ]/i.test(q)?'Theo tài liệu công khai của TubaTek':'From the TubaTek documentation'
 return {doc,body:intro+'\n\n> '+sentence+'\n\n['+doc.repo+' documentation]('+doc.url+'#L'+(idx+1)+') · Automated reply'}
}



