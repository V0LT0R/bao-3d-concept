import { catalogue } from './render.js'
import { pageLinks } from './paths.js'

// Static hosts return the same document for every query. Reuse the server
// renderer before app.js binds focus restoration and keyboard shortcuts.
if (location.search) {
  const data = JSON.parse(document.querySelector('#catalogue-data').textContent)
  const u = JSON.parse(document.querySelector('#labels').textContent)
  const query = Object.fromEntries(new URLSearchParams(location.search))
  document.querySelector('#catalogue').innerHTML = pageLinks(catalogue({ ...data, u, query }), 2)
  for (const link of document.querySelectorAll('.languages [hreflang],link[hreflang]'))
    link.href = link.href.split('?')[0] + location.search
}
