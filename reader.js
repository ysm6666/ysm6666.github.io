function element(parent, tag, text = '', cls = '') {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  el.textContent = text
  parent.append(el)
  return el
}

function imageKey(value) {
  try { value = decodeURIComponent(value) } catch {}
  return value.replace(/\\/g, '/').replace(/^(\.\/)+/, '').normalize('NFC')
}

const markdown = window.markdownit({
  html: false,
  highlight(text, name) {
    const lang = ({hlsl:'cpp',shaderlab:'cpp',cs:'csharp'})[name] || name
    if (!lang || !hljs.getLanguage(lang)) return ''
    return hljs.highlight(text, {language:lang, ignoreIllegals:true}).value
  }
}).use(texmath, {engine:katex, delimiters:['dollars','brackets'], katexOptions:{trust:false, throwOnError:false, maxSize:32, maxExpand:1000, strict:'ignore'}})

markdown.renderer.rules.image = (tokens, i, options, env) => {
  const token = tokens[i]
  const key = imageKey(token.attrGet('src'))
  const alt = markdown.utils.escapeHtml(token.content || key)
  const name = env.assets?.[key]
  if (env.images) env.images.add(key)
  if (!name || !/^[\w-]+\.(png|jpe?g|webp|gif|avif)$/i.test(name)) {
    return `<span class="dim">[待补图 · ${markdown.utils.escapeHtml(key.split('/').pop().split('?')[0])}]</span>`
  }
  return `<img src="${env.base || 'media/'}${name}" alt="${alt}">`
}

function markdownSource(text) {
  return text.replace(/^([ \t]*)<img\s+([^>]+)>\s*$/gmi, (html, indent, attrs) => {
    const src = attrs.match(/\bsrc=["']([^"']+)["']/i)?.[1]
    const alt = attrs.match(/\balt=["']([^"']*)["']/i)?.[1] || ''
    return src ? `${indent}![${alt}](<${src}>)` : html
  })
}

function readImages(text) {
  const images = new Set()
  markdown.render(markdownSource(text), {images})
  return [...images]
}

function renderArticle(root, item, base = 'media/') {
  const reading = element(root,'div','','reading')
  const toc = element(reading,'aside')
  const body = element(reading,'article','','article')
  body.innerHTML = markdown.render(markdownSource(item.body || ''), {assets:item.assets,base})
  const first = body.firstElementChild
  if (first?.tagName === 'H1' && first.textContent.trim() === item.title.trim()) first.remove()
  for (const a of body.querySelectorAll('a')) {
    if (/^https?:\/\//i.test(a.getAttribute('href') || '')) {
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
    } else a.removeAttribute('href')
  }
  for (const table of body.querySelectorAll('table')) {
    const scroll = document.createElement('div')
    scroll.className = 'scroll'
    table.replaceWith(scroll)
    scroll.append(table)
  }
  const headings = body.querySelectorAll('h1,h2,h3,h4')
  toc.hidden = headings.length < 2
  if (!toc.hidden) {
    element(toc,'small','章节目录')
    for (const title of headings) {
      const copy = title.cloneNode(true)
      copy.querySelectorAll('.katex-mathml').forEach(math=>math.remove())
      const jump = element(toc,'button',copy.textContent)
      jump.type = 'button'
      jump.style.paddingLeft = `${Math.max(0, Number(title.tagName[1])-2)*12}px`
      jump.onclick = () => title.scrollIntoView({block:'start'})
    }
  }
  return body
}
