# Stellt aus dem offiziellen Bau und der Stimme Paola ein kleines Paket für den Browser zusammen.
import re,json,sys
M='d_vits-piper-it_IT-paola-medium-int8/vits-piper-it_IT-paola-medium-int8/';O=sys.argv[1]+'/'
def pack(name,files,data,js,fn):
    blob=b'';l=[]
    for path,src in files:
        b=open(src,'rb').read();l.append({'filename':path,'start':len(blob),'end':len(blob)+len(b)});blob+=b
    open(O+data,'wb').write(blob)
    s=open('b2/'+js).read()
    meta=re.search(r'loadPackage\(\{files:\[.*?\],remote_package_size:\d+\}\)',s)
    s=s.replace(meta[0],'loadPackage('+json.dumps({'files':l,'remote_package_size':len(blob)})+')')
    # Verzeichnisse anderer Sprachen stören nicht, die Dateien fehlen einfach.
    assert s.startswith('var Module=typeof Module!="undefined"?Module:{};')
    open(O+fn+'.js','w').write(f'// Angepasster Bau von sherpa-onnx 1.13.8, siehe LIZENZEN.md\nself.{fn}=function(Module){{{s}\nreturn Module}};\n')
    print(data,len(blob))
D=M+'espeak-ng-data/'
E='/usr/share/espeak-ng-data/'
# Einzelne italienische Wörter verweisen auf das englische Wörterbuch. Ohne diese Dateien stürzt die Lautumschrift ab.
pack('laute',[(E+f,D+f) for f in ['phondata','phonindex','phontab','intonations','it_dict','lang/roa/it','en_dict','lang/gmw/en','lang/gmw/en-US']],'laute.data','piper-phonemize-wasm-main.js','ladeLaute')
pack('stimme',[('/stimme.onnx',M+'it_IT-paola-medium.onnx'),('/tokens.txt',M+'tokens.txt')],'stimme.data','sherpa-onnx-wasm-main-tts.js','ladeStimme')
import shutil
shutil.copy('b2/piper-phonemize-wasm-main.wasm',O+'laute.wasm');shutil.copy('b2/sherpa-onnx-wasm-main-tts.wasm',O+'stimme.wasm');shutil.copy('b2/sherpa-onnx-tts.js',O+'sherpa-onnx-tts.js')

# Der Bau reserviert sofort 512 und 256 MB. Auf Handys ist das riskant, deshalb beginnt der Speicher klein und wächst bei Bedarf.
def leb(b,i):
    r=s=0
    while True:
        x=b[i];i+=1;r|=(x&127)<<s;s+=7
        if x<128: return r,i
def enc(n):
    o=b''
    while True:
        c=n&127;n>>=7;o+=bytes([c|(128 if n else 0)])
        if not n: return o
def shrink(f,mb):
    b=open(f,'rb').read();i=8;out=b[:8]
    while i<len(b):
        k=b[i];n,j=leb(b,i+1);body=b[j:j+n]
        if k==5:
            c,q=leb(body,0);fl=body[q];lo,q=leb(body,q+1);hi=leb(body,q)[0] if fl&1 else None
            print(f,'Speicher',lo//16,'MB, höchstens',hi and hi//16,'geteilt' if fl&2 else '->',mb)
            body=enc(1)+bytes([fl])+enc(mb*16)+(enc(hi) if fl&1 else b'')
        out+=bytes([k])+enc(len(body))+body;i=j+n
    open(f,'wb').write(out)
shrink(O+'stimme.wasm',96)

# Die Lautumschrift verlangt geteilten Speicher, den Browser nur auf besonders abgeschirmten Seiten erlauben. Ein einzelner Faden kommt ohne aus.
def unshare(f,mb):
    b=open(f,'rb').read();i=8;out=b[:8];done=0
    while i<len(b):
        k=b[i];n,j=leb(b,i+1);body=b[j:j+n]
        if k==2:
            c,q=leb(body,0);new=enc(c)
            for _ in range(c):
                a=q
                for _ in range(2): l,q=leb(body,q);q+=l
                t=body[q];q+=1
                if t==2:
                    new+=body[a:q];fl=body[q];lo,q=leb(body,q+1);hi,q=leb(body,q)
                    print(f,'Speicher',lo//16,'MB, höchstens',hi//16,'geteilt' if fl&2 else '','->',mb);new+=bytes([1])+enc(mb*16)+enc(hi);done=1
                else:
                    if t in(0,4) : q=leb(body,q)[1]+(1 if t==4 else 0) if t==0 else leb(body,q+1)[1]
                    elif t==1: fl=body[q+1];q=leb(body,q+2)[1];q=leb(body,q)[1] if fl&1 else q
                    elif t==3: q+=2
                    new+=body[a:q]
            assert q==len(body);body=new
        out+=bytes([k])+enc(len(body))+body;i=j+n
    assert done;open(f,'wb').write(out)
unshare(O+'laute.wasm',24)
s=open(O+'ladeLaute.js').read();assert s.count('shared:true')==1
s=re.sub(r',?shared:true','',s);s=re.sub(r'Module\["INITIAL_MEMORY"\]\|\|268435456',str(24*1048576),s)
open(O+'ladeLaute.js','w').write(s)
s=open(O+'ladeLaute.js').read();a='waitAsyncPolyfilled=!Atomics.waitAsync||';assert s.count(a)==1   # Warten zwischen Fäden entfällt
open(O+'ladeLaute.js','w').write(s.replace(a,'waitAsyncPolyfilled=true||'))
