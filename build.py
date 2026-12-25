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
import json
def layout(page):
    return (read(page).replace('WORKSPACE_CSS\n',read('workspace.css')).replace('COMMON_CSS',read('web.css')).replace('SITE_NAV',read('nav.html'))
            .replace('SITE_FOOTER',read('footer.html')).replace('DRAW_JS',read('unit-art.js')+read('draw.js')))
def workspace(name,protocol,words):
    page=layout('review.html').replace('REVIEW_JS',protocol+'\n'+geometry+'\n'+read('page.js')+read('review.js'))
    for key,value in words.items():
        page=page.replace(key,value)
    Path(name).write_text(page)
Path('index.html').write_text(layout('home.html').replace('HOME_JS',read('unit-art.js')+read('envelope-draw.js')+read('envelope-demo.js')))
# Current protocol. The worker, circuits and keys in fast/ come from `npm run build` in zk/.
worker=json.loads(Path('fast','manifest.json').read_text())['files']['worker.js']['sha256']
jobs=read('jobs.js').rstrip().replace('WORKER_HASH',worker[:12])
workspace('review.html',read('fast.js').replace('JOBS_JS',jobs).replace('BRIEF_JS',read('brief.js').rstrip()),{
    'PAGE_TITLE':'Bay limit check',
    'PAGE_NOTE':'<div class="note"><b>This is the earlier bay limit check from ProofBIM 0.7.</b> It proves five limits for one rectangular bay or site and keeps working for existing files. To share a simplified model, use the <a href="envelope.html"><u>envelope workspace</u></a>. Files from one are never accepted by the other.</div>','TRIAL_STATE':'',
    'MAKE_TABS':'<a href="#brief">01 &nbsp;Brief</a><a href="#model">02 &nbsp;Model</a>',
    'ID_PATTERN':'pb2-[a-f0-9]{64}','ID_LENGTH':'68','ID_HINT':'pb2- and 64 hexadecimal characters',
    'OPENING_RISK':'With the opening file and the ID, someone can test guesses of the model, and simple shapes can be guessed.',
    'LOAD_NOTE':' The proof software loads from this site when you start, up to 10 MB in total.',
    'OLD_FILES':'<p class="muted">Is the ID 64 characters long, without pb2-? Use the <a href="legacy.html"><u>legacy verifier</u></a> for files from ProofBIM 0.5 and 0.6.</p>',
    'PROOF_RANGE':'3–2,048','RANGE_NOTE':'1,048.576 m of the datum'})
# Envelope proofs. They use the same worker with their own circuits and formats.
Path('envelope.html').write_text(layout('envelope.html').replace('ENVELOPE_JS','\n'.join([
    read('envelope.js').replace('JOBS_JS',jobs),geometry,read('page.js'),read('unit-art.js')+read('envelope-draw.js')+read('envelope-demo.js'),read('envelope-ui.js')])))
# Protocol of versions 0.5 and 0.6, for proofs and openings that already exist.
# The steps that create new files stay hidden. The tests still use them.
workspace('legacy.html',core.replace('return {commit,prove,verify,legacy}',read('brief.js')+read('legacy.js')+read('opening.js')
        +'\n return {commit,register,brief,envelope,issue,review,opening,handover,status,fits,reach,vertices,stop,max:256,legacy:true}'),{
    'PAGE_TITLE':'Legacy verifier','MAKE_TABS':'','TRIAL_STATE':' hidden',
    'PAGE_NOTE':'<div class="note warn"><b>Only for files made with ProofBIM 0.5 or 0.6.</b> Their model IDs have 64 characters without a prefix. IDs that start with pb2- belong in the <a href="review.html#verify"><u>current workspace</u></a>.</div>',
    'ID_PATTERN':'[a-f0-9]{64}','ID_LENGTH':'64','ID_HINT':'64 hexadecimal characters',
    'OPENING_RISK':'Anyone who has the opening file and the proof can calculate the coordinates.',
    'LOAD_NOTE':'','OLD_FILES':'',
    'PROOF_RANGE':'3–256','RANGE_NOTE':'1,048.575 m below the cap'})
