import numpy as np, gzip, json, base64, sys
D=sys.argv[1]; OUT=sys.argv[2]
def imgs(f):
    with gzip.open(f) as g: return np.frombuffer(g.read(),np.uint8,offset=16).reshape(-1,28,28).astype(np.float32)/255
def labs(f):
    with gzip.open(f) as g: return np.frombuffer(g.read(),np.uint8,offset=8).astype(np.int64)
Xtr=imgs(D+'/train-images-idx3-ubyte.gz'); ytr=labs(D+'/train-labels-idx1-ubyte.gz')
Xte=imgs(D+'/t10k-images-idx3-ubyte.gz'); yte=labs(D+'/t10k-labels-idx1-ubyte.gz')
rng=np.random.default_rng(0)
yy,xx=np.mgrid[0:28,0:28].astype(np.float32); yy-=13.5; xx-=13.5
def augment(X):
    n=len(X)
    a=rng.uniform(-0.25,0.25,n); s=rng.uniform(0.85,1.15,n); sh=rng.uniform(-0.25,0.25,n)
    tx=rng.uniform(-2,2,n); ty=rng.uniform(-2,2,n)
    c,si=np.cos(a)/s,np.sin(a)/s
    # inverse map output coords -> source coords
    sx=c[:,None,None]*xx+(si+sh)[:,None,None]*yy - tx[:,None,None]+13.5
    sy=-si[:,None,None]*xx+c[:,None,None]*yy - ty[:,None,None]+13.5
    x0=np.floor(sx).astype(int); y0=np.floor(sy).astype(int); fx=sx-x0; fy=sy-y0
    def g(yi,xi):
        m=(xi>=0)&(xi<28)&(yi>=0)&(yi<28)
        v=X[np.arange(n)[:,None,None],np.clip(yi,0,27),np.clip(xi,0,27)]
        return v*m
    out=g(y0,x0)*(1-fx)*(1-fy)+g(y0,x0+1)*fx*(1-fy)+g(y0+1,x0)*(1-fx)*fy+g(y0+1,x0+1)*fx*fy
    # random stroke thickness: dilate/erode-ish via gamma
    gm=rng.uniform(0.6,1.4,n)[:,None,None]
    return np.clip(out,0,1)**gm
sizes=[784,128,64,10]
W=[rng.normal(0,np.sqrt(2/sizes[i]),(sizes[i],sizes[i+1])).astype(np.float32) for i in range(3)]
B=[np.zeros(sizes[i+1],np.float32) for i in range(3)]
P=W+B; M=[np.zeros_like(p) for p in P]; V=[np.zeros_like(p) for p in P]; t=0
def fwd(X):
    h1=np.maximum(X@W[0]+B[0],0); h2=np.maximum(h1@W[1]+B[1],0); z=h2@W[2]+B[2]
    return h1,h2,z
EP=20; lr0=2e-3
for ep in range(EP):
    perm=rng.permutation(len(Xtr)); lr=lr0*0.5*(1+np.cos(np.pi*ep/EP))
    for i in range(0,len(perm),128):
        idx=perm[i:i+128]; X=augment(Xtr[idx]).reshape(len(idx),-1); y=ytr[idx]
        h1,h2,z=fwd(X); z-=z.max(1,keepdims=True); p=np.exp(z); p/=p.sum(1,keepdims=True)
        dz=p; dz[np.arange(len(y)),y]-=1; dz/=len(y)
        gW2=h2.T@dz; gB2=dz.sum(0); dh2=dz@W[2].T*(h2>0)
        gW1=h1.T@dh2; gB1=dh2.sum(0); dh1=dh2@W[1].T*(h1>0)
        gW0=X.T@dh1; gB0=dh1.sum(0)
        G=[gW0,gW1,gW2,gB0,gB1,gB2]; t+=1
        for k in range(6):
            if k<3: G[k]=G[k]+1e-5*P[k]
            M[k]=0.9*M[k]+0.1*G[k]; V[k]=0.999*V[k]+0.001*G[k]**2
            P[k]-=lr*(M[k]/(1-0.9**t))/(np.sqrt(V[k]/(1-0.999**t))+1e-8)
    acc=(fwd(Xte.reshape(-1,784))[2].argmax(1)==yte).mean()
    print(ep,round(float(acc),4),flush=True)
# int8 quantize per layer
out={"sizes":sizes,"layers":[]}
for k in range(3):
    w=W[k]; sc=float(np.abs(w).max()/127); q=np.round(w/sc).astype(np.int8)
    out["layers"].append({"scale":sc,"w":base64.b64encode(q.tobytes()).decode(),"b":[round(float(v),5) for v in B[k]]})
Wq=[np.frombuffer(base64.b64decode(l["w"]),np.int8).reshape(sizes[i],sizes[i+1]).astype(np.float32)*l["scale"] for i,l in enumerate(out["layers"])]
h=Xte.reshape(-1,784)
for i in range(3):
    h=h@Wq[i]+B[i]
    if i<2: h=np.maximum(h,0)
print("quantized acc",(h.argmax(1)==yte).mean())
# a few sample test digits for demo
json.dump(out,open(OUT,"w"))
