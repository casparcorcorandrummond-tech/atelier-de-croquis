import torch,torch.nn as nn,torch.nn.functional as F
def cbr(i,o,k=3,s=1,g=1): return nn.Sequential(nn.Conv2d(i,o,k,s,k//2,groups=g,bias=False),nn.BatchNorm2d(o),nn.ReLU(True))
class IR(nn.Module):
    """Bloc résiduel inversé (MobileNetV2) : efficace en WebAssembly."""
    def __init__(s,i,o,st=1,e=3,k=3):
        super().__init__(); h=i*e; s.r=st==1 and i==o
        s.b=nn.Sequential(cbr(i,h,1),cbr(h,h,k,st,h),nn.Conv2d(h,o,1,bias=False),nn.BatchNorm2d(o))
    def forward(s,x): y=s.b(x); return x+y if s.r else y
class RB(nn.Module):
    """Bloc résiduel classique (convolutions pleines)."""
    def __init__(s,i,o,st=1,k=3):
        super().__init__(); s.r=st==1 and i==o; s.b=nn.Sequential(cbr(i,o,3,st),nn.Conv2d(o,o,3,1,1,bias=False),nn.BatchNorm2d(o))
    def forward(s,x): y=s.b(x); return F.relu(x+y if s.r else y)
class Unet(nn.Module):
    """U-Net léger ; entrée RGB [0,1], sortie à demi-résolution : S surfaces (logits) + L lignes/attributs (logits)."""
    def __init__(s,S=11,L=9,w=(24,40,72,112,160),kind="unet"):
        super().__init__(); s.kind="unet" if kind=="plain" else kind; IR=RB if kind=="plain" else globals()["IR"]; w=(24,40,64,96,128) if kind=="plain" else w; a,b,c,d,e=w; kind=s.kind; s.S=S
        s.s0=nn.Sequential(cbr(3,a,3,2),cbr(a,a))
        s.s1=nn.Sequential(IR(a,b,2),IR(b,b)); s.s2=nn.Sequential(IR(b,c,2,k=5),IR(c,c),IR(c,c))
        s.s3=nn.Sequential(IR(c,d,2,k=5),IR(d,d),IR(d,d)); s.s4=nn.Sequential(IR(d,e,2,k=5),IR(e,e),IR(e,e,k=5))
        if kind=="unet":
            s.u3=cbr(e+d,96); s.u2=cbr(96+c,64); s.u1=cbr(64+b,48); s.u0=nn.Sequential(cbr(48+a,32),cbr(32,32)); f=32
        else: # DeepLabV3+ : ASPP + un seul raccord fin
            s.as_=nn.ModuleList([cbr(e,64,1)]+[nn.Sequential(nn.Conv2d(e,64,3,1,r,dilation=r,bias=False),nn.BatchNorm2d(64),nn.ReLU(True)) for r in(2,4)])
            s.pj=cbr(192,96,1); s.u0=nn.Sequential(cbr(96+a+b,48),cbr(48,32)); f=32
        s.o=nn.Conv2d(f,S+L,1)
    def forward(s,x):
        x=(x-.8)*3.; a=s.s0(x); b=s.s1(a); c=s.s2(b); d=s.s3(c); e=s.s4(d); up=lambda t:F.interpolate(t,scale_factor=2.,mode="bilinear",align_corners=False)
        if s.kind=="unet":
            y=s.u3(torch.cat([up(e),d],1)); y=s.u2(torch.cat([up(y),c],1)); y=s.u1(torch.cat([up(y),b],1)); y=s.u0(torch.cat([up(y),a],1))
        else:
            y=s.pj(torch.cat([m(e) for m in s.as_],1)); y=F.interpolate(y,scale_factor=16.,mode="bilinear",align_corners=False); y=s.u0(torch.cat([y,up(b),a],1))
        return s.o(y)
