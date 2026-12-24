from pathlib import Path
def read(name):
    return Path('src',name).read_text()
core='/*'+read('LICENSE-noble.txt')+'*/\n'+read('noble.js')+read('proof.js')
def render(template,link):
    header=read('header.html').replace('LINK',link)
    return (read(template).replace('STYLE',read('style.css')).replace('HEADER',header)
            .replace('PANEL',read('panel.html')).replace('CORE',core).replace('UI_SCRIPT',read('ui.js')))
Path('Verifier.html').write_text(render('verify.html','<a href="index.html?v=04">← Provera modela</a>'))
demo=render('base.html','<a href="Verifier.html?v=04" target="_blank" rel="noopener">Proveri dokaz ↗</a>')
for name in ['index.html','ProofBIM-MVP.html']:
    Path(name).write_text(demo)
