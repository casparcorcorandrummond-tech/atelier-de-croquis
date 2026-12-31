"""PyTorch -> ONNX (float16 pour les poids, puis comparaison numérique)."""
import sys,torch,numpy as np,onnx,onnxruntime as ort
from onnx import numpy_helper as nh, TensorProto, helper
from model import Unet
ck=torch.load(sys.argv[1]); m=Unet(kind=ck["kind"]); m.load_state_dict(ck["m"]); m.eval(); x=torch.rand(1,3,448,448)
torch.onnx.export(m,x,"/tmp/m.onnx" if len(sys.argv)<4 else sys.argv[3],input_names=["x"],output_names=["y"],opset_version=17,dynamo=False)
p="/tmp/m.onnx" if len(sys.argv)<4 else sys.argv[3]; g=onnx.load(p)
# poids stockés en float16, reconvertis en float32 au chargement : deux fois plus léger, même calcul
new=[];cast=[]
for t in g.graph.initializer:
    a=nh.to_array(t)
    if a.dtype==np.float32 and a.size>64:
        new.append(nh.from_array(a.astype(np.float16),t.name+"_h")); cast.append(helper.make_node("Cast",[t.name+"_h"],[t.name],to=TensorProto.FLOAT))
    else: new.append(t)
del g.graph.initializer[:]; g.graph.initializer.extend(new); n=list(g.graph.node); del g.graph.node[:]; g.graph.node.extend(cast+n)
onnx.checker.check_model(g); onnx.save(g,sys.argv[2])
y=ort.InferenceSession(sys.argv[2]).run(None,{"x":x.numpy()})[0]; import os
print("écart max",np.abs(y-m(x).detach().numpy()).max(),"taille",os.path.getsize(sys.argv[2])/1e6,"Mo",y.shape)
