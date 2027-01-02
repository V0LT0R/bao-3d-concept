// Each public route is a directory with an index.html. Relative URLs
// keep deep links working under either a project prefix or a custom domain.
export function pageLinks(html, depth) {
  const root = '../'.repeat(depth) || './'
  return html.replace(/\b(href|src|data-link)="\/(?!\/)([^"]*)"/g, (_, key, path) => {
    if (path === 'portrait') path = 'static/art/portrait.webp'
    if (/^(ru|uk|en)\//.test(path)) path = path.replace(/^([^?#]*?)(?:\/)?(?=[?#]|$)/, '$1/')
    return `${key}="${root}${path}"`
  })
}
