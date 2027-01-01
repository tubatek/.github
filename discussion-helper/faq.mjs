export const rules=[
['mfe',/^(?:how (?:do i|to) install|install|cách cài|cài đặt) (?:tubatek mfe|@tubatek\/mfe|mfe)(?: with npm| bằng npm)?$/, 'npm install @tubatek/mfe','Run','Chạy'],
['mfe',/^(?:which frameworks (?:are supported|does mfe support)|supported frameworks|mfe hỗ trợ framework nào)$/, 'Vanilla, Vue, React, Angular and Custom Elements','Source integrations','Các tích hợp mã nguồn'],
['mfe-demo',/^(?:how (?:do i|to) run (?:the |mfe )?demo locally|run locally|cách chạy demo local|chạy demo trên máy như thế nào)$/, 'npm ci\nnpm start','With Node.js 24 and npm, run in the cloned mfe-demo folder','Dùng Node.js 24 và npm, chạy trong thư mục mfe-demo đã clone','Install Node.js 24 and npm'],
['mfe-demo',/^(?:what port does the demo use|demo port|demo chạy cổng nào)$/, 'http://127.0.0.1:4178','Local demo','Demo cục bộ'],
['design-system',/^(?:how (?:do i|to) install|install|cách cài|cài đặt) (?:@tubatek\/ui|tubatek ui|tubatek design system)(?: with npm| bằng npm)?$/, 'npm install @tubatek/ui@1.0.1 vue@^3.5','For UI 1.0.1 run','Với UI 1.0.1, chạy','','docs/distribution.md'],
['design-system',/^(?:where is (?:the )?(?:live )?design lab|design lab url|design lab ở đâu)$/, 'https://tubatek-design-system.pages.dev/','Live Design Lab','Design Lab trực tuyến'],
['.github',/^(?:where (?:are|can i find) (?:the )?(?:shared )?(?:issue and (?:pr|pull request) templates|contribution guidelines)|hướng dẫn đóng góp ở đâu)$/, 'Shared contribution guidance and issue/pull request templates','See the .github repository. Project-specific instructions take precedence.','Xem repo .github. Ưu tiên hướng dẫn riêng của dự án.','Project-specific instructions take precedence'],
['.github',/^(?:where is (?:the )?(?:organization|org) profile (?:readme|file)|file profile của tổ chức ở đâu)$/, 'profile/README.md','Organization profile file','Tệp hồ sơ tổ chức']
]
export function match(repo,d){
 if(!['Q&A','General'].includes(d.category.name)||d.comments.totalCount!==0||d.closed||d.locked||d.isAnswered||d.author?.__typename!=='User'||/bot$/i.test(d.author.login))return
 const clean=s=>s.trim().toLowerCase().replace(/[?.!]$/,'').trim().replace(/ +/g,' ')
 const parts=[d.title,d.body].map(clean).filter(s=>s&&!/^(hi|hello|thanks|thank you|xin chào|cảm ơn)$/.test(s))
 if(!parts.length)return
 return rules.find(([r,re])=>r===repo&&parts.every(s=>re.test(s)||s===repo)&&parts.some(s=>re.test(s)))
}
export function answer(rule,d,doc){
 const [repo,,e,en,vi,extra='',path='README.md']=rule
 if(!doc.replaceAll('\r','').includes(e)||!doc.includes(extra))return
 const prefix=/[à-ỹ]/i.test(d.title+d.body)?vi:en
 return prefix+(repo==='.github'&&e.startsWith('Shared')?'':'\n\n~~~\n'+e+'\n~~~')+'\n\n[Documentation](https://github.com/tubatek/'+repo+'/blob/main/'+path+') · Automated reply'
}
