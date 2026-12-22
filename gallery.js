const $ = selector => document.querySelector(selector)
const {works, journal, profile} = window.portfolio
$('.signature strong').textContent = profile.name
$('.signature small').textContent = profile.role
$('#credit').textContent = [profile.name, profile.role].filter(Boolean).join('　/　')
$('#bio').textContent = profile.bio
if (profile.github) {
  $('#github').href = profile.github
  $('#github').hidden = false
}
if (profile.email) {
  $('#contact').textContent = profile.email
  $('#contact').href = 'mailto:' + profile.email
  $('#contact').hidden = false
}
const featured = works.filter(w => w.featured)
const experiments = works.filter(w => !w.featured)
const page = $('#page'), home = $('#home')
const video = frame => /\.(mp4|webm)$/i.test(frame.file)
const route = (item, group, index) => `#${group}/${item.id}` + (index == null ? '' : `/${index}`)
const zoom = $('#zoom')
let timer, advance
let autoplay = true

function showMedia(host, frame, controls = false) {
  host.replaceChildren()
  const el = element(host, video(frame) ? 'video' : 'img')
  if (video(frame)) {
    el.controls = controls
    el.playsInline = true
    el.muted = true
    el.loop = true
    el.autoplay = true
    el.setAttribute('aria-label',frame.caption || frame.label)
  } else el.alt = frame.caption || frame.label
  el.src = 'media/' + frame.file
  return el
}

function choices(container, labels, index, select, includeOne = false) {
  container.replaceChildren()
  function choose(n) {
    Array.from(container.children).forEach((b,i) => b.setAttribute('aria-pressed', String(i === n)))
    select(n)
  }
  if (labels.length > 1 || includeOne) labels.forEach((label,i) => {
    element(container,'button',label).onclick = () => choose(i)
  })
  choose(index)
  return choose
}

function syncPlayback() {
  clearTimeout(timer)
  const playing = autoplay && advance && !home.hidden && !document.hidden
  $('#play').textContent = playing ? '暂停' : '播放图集'
  if (playing) timer = setTimeout(advance, 3000)
}
$('#play').onclick = () => {
  autoplay = !autoplay
  syncPlayback()
}
document.addEventListener('visibilitychange', syncPlayback)

function showFeatured(work) {
  $('#hero h1').textContent = work.title
  $('#hero .eyebrow').textContent = work.category
  $('#hero p').textContent = work.intro
  const count = work.frames.length
  $('.bar').hidden = count === 1
  const select = choices($('#frames'),work.frames.map(f=>f.label),work.cover,i=>{
    showMedia($('#scene'),work.frames[i])
    $('#counter').textContent = `${i+1} / ${count}`
    $('#openFeatured').href = route(work,'work',i)
    advance = count > 1 ? () => select((i+1)%count) : null
    syncPlayback()
  })
}

function cards(items) {
  const host = $('.cards')
  host.replaceChildren()
  for (const work of items) {
    const card = element(host,'a','','card')
    card.href = route(work,'work')
    const media = element(card,'div','','cover')
    const cover = work.frames[work.cover]
    const clip = work.frames.find(video)
    const preview = showMedia(media,cover)
    if (video(cover)) {
      preview.autoplay = false
      preview.preload = 'metadata'
    }
    if (clip) {
      card.onmouseenter = () => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        if (video(cover)) preview.play().catch(()=>{})
        else showMedia(media,clip)
      }
      card.onmouseleave = () => video(cover) ? preview.pause() : showMedia(media,cover)
    }
    const line = element(card,'div','','line')
    element(line,'b',work.title+' ↗')
    element(line,'small',work.category)
    element(card,'p',work.intro)
  }
}

function featuredNavigation() {
  const rail = $('#projects')
  let selected = 0
  function pick(index) {
    selected = (index + featured.length) % featured.length
    showFeatured(featured[selected])
    $('#projectCount').textContent = `${selected + 1} / ${featured.length}`
    Array.from(rail.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(selected === i)))
    const button = rail.children[selected]
    if (button) rail.scrollTo({left:button.offsetLeft-(rail.clientWidth-button.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
  }
  if (featured.length > 1) {
    $('.projectArrows').hidden = false
    featured.forEach((work,i)=>{
      const button = element(rail,'button')
      const cover = work.frames[work.cover]
      const frame = video(cover) ? work.frames.find(f=>!video(f)) || cover : cover
      const image = element(button,video(frame)?'video':'img')
      if (video(frame)) { image.preload='metadata'; image.muted=true; image.playsInline=true }
      else { image.alt=''; image.loading='lazy' }
      image.src = 'media/'+frame.file
      element(button,'span',work.title)
      button.title = work.title
      button.onclick = ()=>pick(i)
    })
    $('#previousProject').onclick=()=>pick(selected-1)
    $('#nextProject').onclick=()=>pick(selected+1)
    rail.onkeydown = e=>{
      if (!['ArrowRight','ArrowLeft'].includes(e.key)) return
      e.preventDefault()
      pick(selected+(e.key==='ArrowLeft'?-1:1))
      rail.children[selected].focus({preventScroll:true})
    }
    let start
    $('#hero').addEventListener('touchstart',e=>{
      start = e.touches.length===1 && !e.target.closest('button,a,.bar') ? e.touches[0] : null
    },{passive:true})
    $('#hero').addEventListener('touchend',e=>{
      if (!start) return
      const dx=e.changedTouches[0].clientX-start.clientX
      const dy=e.changedTouches[0].clientY-start.clientY
      if (Math.abs(dx)>52 && Math.abs(dx)>1.5*Math.abs(dy)) pick(selected+(dx<0?1:-1))
      start=null
    },{passive:true})
  } else rail.hidden=true
  pick(0)
}

function readingTime(item) {
  const text = item.body.replace(/!\[[^\]]*\]\([^\n]*?\)/g,'').replace(/https?:\/\/\S+/g,'')
  const han = text.match(/\p{Script=Han}/gu)?.length || 0
  const words = text.match(/[A-Za-z0-9_]+/g)?.length || 0
  return `约 ${Math.max(1,Math.ceil(han/350 + words/190))} 分钟`
}
const sections = new Map()
for (const note of journal) {
  if (!sections.has(note.section)) sections.set(note.section,new Set())
  if (note.category) sections.get(note.section).add(note.category)
}
for (const kind of new Set(journal.map(n=>n.kind))) $('#kindFilter').add(new Option(kind,kind))
let noteSection='', noteTopic='', notePage=1, expandedSection=''
function notes() {
  const query = $('#search').value.trim().toLowerCase()
  const kind = $('#kindFilter').value
  const pool = journal.filter(item=>(!kind || kind===item.kind) && [item.title,item.section,item.category,item.kind,item.author,item.body].join(' ').toLowerCase().includes(query))
  const host = $('#entries'), filters=$('#categoryNav'), pager=$('#pagination')
  host.replaceChildren()
  filters.replaceChildren()
  pager.replaceChildren()
  function filter(container,section,topic,count) {
    const button = element(container,'button','',topic?'subtopic':'')
    element(button,'span',topic || section || '全部笔记')
    element(button,'span',String(count),'total')
    button.setAttribute('aria-pressed',String(section===noteSection && topic===noteTopic))
    button.onclick = ()=>{
      if (!topic) expandedSection = expandedSection === section ? '' : section
      noteSection = section
      noteTopic = topic
      notePage = 1
      notes()
      const active = $('#categoryNav [aria-pressed=true]')
      active.focus({preventScroll:true})
      active.scrollIntoView({block:'nearest'})
    }
    return button
  }
  filter(filters,'','',pool.length)
  let groupId = 0
  for (const [section,topics] of sections) {
    const subset = pool.filter(n=>n.section===section)
    const heading = filter(filters,section,'',subset.length)
    if (!topics.size) continue
    const children = element(filters,'div','','subtopics')
    children.id = `subtopics-${++groupId}`
    children.hidden = expandedSection !== section
    heading.setAttribute('aria-controls',children.id)
    heading.setAttribute('aria-expanded',String(!children.hidden))
    for (const topic of topics) filter(children,section,topic,subset.filter(n=>n.category===topic).length)
  }
  const result=pool.filter(n=>(!noteSection || n.section===noteSection) && (!noteTopic || n.category===noteTopic))
  const pages=Math.max(1,Math.ceil(result.length/profile.pageSize))
  notePage=Math.min(pages,notePage)
  const start=(notePage-1)*profile.pageSize
  $('#matches').textContent=`${noteTopic || noteSection || '全部笔记'}　${result.length} 篇`
  for (const note of result.slice(start,start+profile.pageSize)) {
    const entry=element(host,'a','','entry')
    entry.href=route(note,'note')
    const text=element(entry,'div')
    element(text,'small',[note.category||note.section,note.kind].join('　·　'))
    element(text,'span',note.title)
    element(entry,'span',readingTime(note)+'　↗','dim')
  }
  if (!result.length) element(host,'p','没有匹配的笔记，试试其他分类或关键词。','dim')
  if (pages<=1) return
  function jump(index,label) {
    const button=element(pager,'button',label)
    button.disabled=index<1 || index>pages
    if (index===notePage) button.setAttribute('aria-current','page')
    button.onclick=()=>{notePage=index;notes();$('#journal').scrollIntoView()}
  }
  jump(notePage-1,'上一页')
  const first=Math.max(1,Math.min(notePage-2,pages-4))
  for (let i=first;i<=Math.min(pages,first+4);i++) jump(i,String(i))
  jump(notePage+1,'下一页')
}

function comparison(host, pair) {
  host.replaceChildren()
  const box = element(host,'div','','compare')
  for (const frame of pair) {
    const img = element(box,'img')
    img.src = 'media/' + frame.file
    img.alt = frame.label
  }
  const input = element(box,'input')
  input.type = 'range'
  input.setAttribute('aria-label','调整对比图分界线')
  input.oninput = () => box.style.setProperty('--split',input.value+'%')
  input.oninput()
  element(box,'span','↔')
}

function project(work, start) {
  element(page,'p',work.intro,'dim')
  const controls = element(page,'div','','choices actions')
  const stage = element(page,'div','','stage')
  const caption = element(page,'p','','caption')
  const pair = work.frames.filter(f=>!video(f)).slice(0,2)
  const labels = work.frames.map(f=>f.label)
  if (work.compare && pair.length === 2) labels.push('拖动对比')
  choices(controls,labels,work.frames[start] ? start : work.cover,i=>{
    const frame = work.frames[i]
    if (frame) {
      showMedia(stage,frame,true)
      caption.textContent = frame.caption || frame.label
    } else {
      comparison(stage,pair)
      caption.textContent = `左侧 · ${pair[0].label}　　　 右侧 · ${pair[1].label}`
    }
  })
}

function navigate() {
  const [kind,id,n] = location.hash.slice(1).split('/')
  const isNote = kind === 'note'
  const item = id && (isNote ? journal : works).find(entry=>entry.id===id)
  page.replaceChildren()
  page.hidden = !item
  home.hidden = !!item
  syncPlayback()
  document.title = item ? `${item.title} · ${profile.name}` : [profile.name,profile.role].filter(Boolean).join(' · ')
  for (const v of home.querySelectorAll('video')) {
    if (item) v.pause()
    else if (v.autoplay) v.play().catch(()=>{})
  }
  if (!item) {
    if (['featured','gallery','journal'].includes(kind)) $('#'+kind).scrollIntoView()
    else window.scrollTo(0,0)
    return
  }
  const actions = element(page,'div','','actions')
  const back = element(actions,'a','← 返回'+(isNote ? '技术笔记' : item.featured ? '精选项目' : '渲染实验'),'back')
  back.href = isNote ? '#journal' : item.featured ? '#featured' : '#gallery'
  const linked = isNote ? works.find(w=>w.id===item.related) : null
  if (linked) element(actions,'a','查看项目 ↗','outline').href = route(linked,'work')
  if (item.source && /^https:\/\//i.test(item.source)) {
    const source = element(actions,'a',isNote?'参考来源 ↗':'项目源码 ↗','outline')
    source.href = item.source
    source.target = '_blank'
    source.rel = 'noopener noreferrer'
  }
  const meta = isNote ? [item.section,item.category,item.kind,readingTime(item)] : [item.category,item.tags]
  element(page,'div', [item.draft?'本地草稿':'',...meta].filter(Boolean).join('　/　'),'eyebrow')
  element(page,'h1',item.title)
  if (isNote && item.author) element(page,'p',`来源署名　${item.author}`,'dim')
  if (!isNote) project(item,Number(n))
  if (item.body) renderArticle(page,item)
  if (!isNote) {
    for (const note of journal.filter(a=>a.related===item.id)) {
      const link = element(page,'a','','entry')
      link.href = route(note,'note')
      element(link,'small','相关阅读')
      element(link,'span',note.title)
      element(link,'span','↗')
    }
  }
  window.scrollTo(0,0)
}

page.addEventListener('click',event=>{
  if (!event.target.matches('.article img,.stage>img')) return
  const img = zoom.querySelector('img')
  img.src = event.target.src
  img.alt = event.target.alt
  img.className = ''
  zoom.showModal()
})
zoom.querySelector('button').onclick = () => zoom.close()
zoom.querySelector('img').onclick = e => e.currentTarget.classList.toggle('full')
for (const [id,count] of [['featured',featured.length],['gallery',experiments.length],['journal',journal.length]]) {
  $('#'+id).hidden = !count
  $(`nav a[href="#${id}"]`).hidden = !count
}
if (featured.length) featuredNavigation()
const categories = ['全部',...new Set(experiments.map(item=>item.category).filter(Boolean))]
choices($('#filter'),categories,0,i=>cards(i ? experiments.filter(w=>w.category===categories[i]) : experiments))
$('#search').oninput = $('#kindFilter').onchange = ()=>{notePage=1;notes()}
notes()
$('#top').onclick = () => window.scrollTo(0,0)
window.addEventListener('hashchange',navigate)
navigate()
