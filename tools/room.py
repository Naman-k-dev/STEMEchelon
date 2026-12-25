import bpy,math,random,sys,os
from mathutils import Vector
b=bpy; o=b.ops
o.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.max_bounces=3;s.cycles.use_denoising=False
s.render.resolution_x=1920;s.render.resolution_y=1100;s.render.resolution_percentage=100
s.world=b.data.worlds.new('Night');s.world.color=(0.015,0.03,0.05)
s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=93
s.render.filepath=os.path.abspath('site/assets/laboratory.webp')
def material(name,col,m=0,r=.35,glow=0):
 a=b.data.materials.new(name);a.use_nodes=True
 n=a.node_tree.nodes['Principled BSDF']
 for k,v in [('Base Color',(*col,1)),('Metallic',m),('Roughness',r),('Emission Color',(*col,1)),('Emission Strength',glow)]:n.inputs[k].default_value=v
 return a
steel=material('Gunmetal',(.065,.09,.12),.62);dark=material('Enamel',(.012,.022,.034),.3);al=material('Aluminium',(.27,.35,.41),.76);blue=material('Accent',(.085,.26,.43),.45);glass=material('Glass',(.025,.069,.1),.65,.09);bar=material('Tube',(.37,.75,1),glow=8);dim=material('Display',(.09,.29,.52),glow=1.7)
def block(x,y,z,w,d,h,mt,bev=0):
 mesh=b.data.meshes.new('Lab')
 mesh.from_pydata([(i*w/2,j*d/2,k*h/2) for k in [-1,1] for j in [-1,1] for i in [-1,1]],[],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)])
 a=b.data.objects.new('Lab',mesh);b.context.collection.objects.link(a);a.location=x,y,z;a.data.materials.append(mt)
 if bev:
  mod=a.modifiers.new('lip','BEVEL');mod.width=bev;mod.segments=2
 return a
def panel(x,y,z,w,d,powr,c):
 a=b.data.objects.new('key',b.data.lights.new('key','AREA'));b.context.collection.objects.link(a);a.location=x,y,z;a.data.shape='RECTANGLE';a.data.size=w;a.data.size_y=d;a.data.color=c;a.data.energy=powr
random.seed(6)
block(0,0,-.06,35,35,.12,steel)
block(0,0,5.3,35,35,.12,dark)
block(0,5,2,27,.2,8,dark)
for i in range(-10,11):
 x=1.4*i
 block(x,4.82,2.4,1.38,.15,5,steel,.02)
 block(x,4.71,2.95,1.29,.055,2.7,glass)
 for j in [-.62,.62]:block(x+j,4.6,2.8,.05,.29,3.6,al)
 if i%4==0:
  for j in range(12):block(x-.43+j*.08,4.5,2.8,.053,.25,4,steel)
  block(x-.53,4.52,3,.018,.03,3.6,dim)
 if i%4==2:
  block(x,4.49,3.55,1.1,.06,.02,bar)
 for z in [.35,.68,1.01]:
  block(x,3.6,z,1.36,1.25,.32,dark,.03);block(x,2.95,z+.08,.6,.05,.026,al)
 block(x,3.5,1.21,1.4,1.38,.10,al)
 if i%3!=0:
  block(x,3.8,1.5,.09,.18,.55,steel)
  block(x,3.62,1.84,1.14,.1,.73,dark,.03)
  block(x,3.55,1.84,1.08,.02,.65,glass)
  for n in range(16):
   w=random.uniform(.06,.47)
   block(x-.5+w/2,3.53,1.56+n*.036,w,.015,.009,dim if n%3 else al)
   if n<13:block(x+.06+n*.035,3.53,1.84,.02,.01,random.uniform(.10,.42),dim)
 else:
  for j in range(3):
   block(x,3.38,1.38+j*.245,.95,.74,.232,steel,.035)
   block(x-.2,2.992,1.38+j*.245,.38,.02,.1,glass)
   for k in range(4):block(x+.10+k*.095,2.987,1.38+j*.245,.04,.01,.028,dim if j!=1 else bar)
for j in range(6):
 y=4-j*2.2
 block(0,y,4.98,28,.26,.45,steel)
 for x in range(-12,14,4):
  block(x,y,4.72,3.68,.3,.14,al)
  block(x,y-.15,4.65,3.25,.15,.075,bar)
  panel(x,y,4.55,3,.35,105,(.32,.63,1))
for x in [-5.6,2.9,7.5]:
 block(x,1.35,2.4,.52,.85,5,dark,.06)
 for i in [-1,1]:block(x+i*.23,.91,2.4,.024,.06,4.65,al)
 block(x-.21,.87,3.25,.025,.05,1.8,dim)
for x in [0,5,-4]:
 panel(x,2.6,3.6,2,.5,125,(.28,.61,1))
for x in [-5.5,6.2]:
 block(x,-1.8,.65,3,4,1.3,dark,.04);block(x,-1.8,1.32,3.1,4.1,.08,steel,.03)
 for j in range(3):
  block(x,-1.2,1.55+.4*j,1.9,1.1,.39,steel,.035)
  block(x,-1.78,1.55+.4*j,1.8,.05,.31,dark)
  for k in range(9):block(x-.59+k*.14,-1.81,1.55+.4*j,.064,.02,.022,dim if k<8 else bar)
o.object.camera_add(location=(3,-7.15,2.25));cam=b.context.object;s.camera=cam
cam.rotation_euler=(Vector((1,3,2.68))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=28;cam.data.dof.use_dof=True;cam.data.dof.focus_distance=2.25;cam.data.dof.aperture_fstop=1.25
o.render.render(write_still=True)
