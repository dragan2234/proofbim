from pathlib import Path
def read(name):
    return Path('src',name).read_text()
core='/*'+read('LICENSE-noble.txt')+'*/\n'+read('noble.js')+read('proof.js')
def render(template,link):
    header=read('header.html').replace('LINK',link)
    return (read(template).replace('STYLE',read('style.css')).replace('HEADER',header)
            .replace('PANEL',read('panel.html')).replace('CORE',core).replace('UI_SCRIPT',read('ui.js')))
Path('Verifier.html').write_text(render('verify.html','<a href="ProofBIM-MVP.html">← Provera modela</a>'))
demo=render('base.html','<a href="Verifier.html?v=04" target="_blank" rel="noopener">Proveri dokaz ↗</a>')
for name in ["ProofBIM-MVP.html"]:
    Path(name).write_text(demo)
# Keep the original Serbian demo and its proof formats independent.
legacy=read('base.html')
geometry=legacy[legacy.index('function box('):legacy.index("let view=")]
geometry=geometry.replace('Nepodržan ili neispravan OBJ, red','Invalid or unsupported OBJ at line').replace('Nedostaju površine modela.', 'No faces found in the model.')
review=core.replace('return {commit,prove,verify,legacy}', read('brief.js')+read('opening.js')+'\n return {commit,brief,envelope,issue,review,opening,handover}')
def layout(page):
    return (read(page).replace('COMMON_CSS',read('web.css')).replace('SITE_NAV',read('nav.html'))
            .replace('SITE_FOOTER',read('footer.html')).replace('DRAW_JS',read('draw.js')))
Path('index.html').write_text(layout('home.html'))
Path('review.html').write_text(layout('review.html').replace('REVIEW_JS',review+'\n'+geometry+'\n'+read('review.js')))
