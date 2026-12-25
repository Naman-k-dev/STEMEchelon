import bpy,math,os
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,c,m=.85,r=.26):
 a=bpy.data.materials.new(name);a.diffuse_color=(*c,1);a.metallic=m;a.roughness=r;return a
alu=mat('silver',(.55,.68,.8));black=mat('obsidian',(.02,.033,.05),.7);gun=mat('blued',(.10,.15,.2));pol=mat('chrome',(.7,.8,.9),1,.14);white=mat('ceramic',(.82,.88,.9),.36,.32);light=mat('led',(.34,.87,1),0)
def form(name,parts):
 V=[];F=[];I=[];M=[]
 for profile,material,n,arc,angle in parts:
  if material not in M:M.append(material)
  v=len(V);L=len(profile)
  for i in range(n+1):
   a=angle+arc*i/n
   for j,(r,z) in enumerate(profile):
    V.append((r*cos(a),r*sin(a),z))
    if i<n:
     x=v+i*L+j;y=v+i*L+(j+1)%L;F.append([x,x+L,y+L,y]);I.append(M.index(material))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(V,[],F)
 for a in M:mesh.materials.append(a)
 for p,i in zip(mesh.polygons,I):p.material_index=i
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
def ring(R,w,z,d,m,bev=.004,n=144,arc=2*pi,a=0):
 B=bev;Z=z+d;r=R-w
 return ([(r+B,z),(R-B,z),(R,z+B),(R,Z-B),(R-B,Z),(r+B,Z),(r,Z-B),(r,z+B)],m,n,arc,a)
for k,R in enumerate([1.63,1.335,1.045]):
 w=.16 if k==0 else .128;d=.135 if k==0 else .104
 parts=[ring(R,w,-d,2*d,alu if k!=1 else gun,.016),ring(R+.007,.01,-d*.58,d*1.16,black,.002),ring(R-w+.01,.02,-d*.69,d*1.38,gun),ring(R-w-.005,.012,-.02,.04,light,.002)]
 for side in [1,-1]:
  z=side*d
  parts.extend([ring(R-.024,w-.048,z-.003,.006,white if k!=1 else black,.001),ring(R+.011,.018,side*d*.65-.008,.016,pol,.002),ring(R+.011,.015,side*.044-.006,.012,light if k==1 else gun,.002)])
  for j in range(120):
   parts.append(ring(R-.044,.052 if j%5==0 else .022,z-.005,.01,black if k!=1 else alu,0,1,.013 if j%5==0 else .005,j*pi/60))
 for j in range(8):
  parts.extend([ring(R+.014,.012,-.036,.072,gun,0,14,.67,j*pi/4),ring(R+.015,.01,-.012,.024,light,0,9,.33,j*pi/4+.13)])
 form('Gimbal'+str(k),parts)
P=[]
for i,(r,z,h,m) in enumerate([(1.60,0,.16,black),(1.59,.16,.035,pol),(1.54,.19,.038,light),(1.58,.227,.16,gun),(1.56,.386,.035,pol),(1.52,.42,.06,black),(1.47,.477,.045,alu),(1.4,.51,.035,black),(1.26,.543,.019,light),(1.24,.55,.025,gun),(.94,.57,.035,pol),(.9,.6,.045,black),(.84,.64,.027,light),(.8,.665,.038,gun)]):
 P.append(ring(r,r-.01,z,h,m,.007))
for j in range(128):P.append(ring(1.586,.02,.254,.095,black,0,1,.019,j*pi/64))
form('Foot',P)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('site/assets/instrument.glb'),export_format='GLB')
