from pathlib import Path
def read(s):return Path('src/'+s).read_text()
core='/*'+read('LICENSE-noble.txt')+'*/\n'+read('noble.js')+read('proof.js')
Path('Verifier.html').write_text(read('verify.html').replace('CORE',core))
s=Path('src/base.html').read_text()
s=s.replace('01 / LOKALNA PROVERA · BEZ ZK DOKAZA','01 / GEOMETRIJA + 02 / ZK KOTA').replace('Preuzmi izveštaj · JSON','Lokalni izveštaj · bez dokaza').replace('<p>Model ostaje',read('panel.html')+'<p>Model ostaje').replace('Za nezavisnu proveru potreban je isti model.','Za proveru lokalnog izveštaja potreban je isti model. Odvojeni ZK dokaz ne sadrži koordinate.').replace('function refresh(){','function refresh(full=true){\n invalidate(full)').replace('$(k).oninput=refresh',"""$(k).oninput=()=>{refresh(k!=='height'&&k!=='inset');$('generate').disabled=!model||!report}""").replace('window.onresize=draw;',core+read('ui.js')+'\nwindow.onresize=draw;')
Path('ProofBIM-MVP.html').write_text(s)

Path('index.html').write_text(s)
