"""Rush Legion: assets in metres, Y up in Three and Z up in Blender."""
import bpy
import bmesh
import json
import math
from mathutils import Vector, Matrix
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
library = bpy.context.scene
library.name = "Oficina"
colors = {}


def material(hexcode):
    if hexcode not in colors:
        mat = bpy.data.materials.new(hexcode)
        mat.diffuse_color = [((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4
                             for i in (0,2,4)] + [1]
        colors[hexcode] = mat
    return colors[hexcode]


def solid(name, bm, coll, color):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(material(color))
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


def block(bm, center, size):
    matrix = Matrix.Translation(center) @ Matrix.Diagonal((*size, 1))
    bmesh.ops.create_cube(bm, size=1, matrix=matrix)



from math import sin, cos, pi, tau
import base64
import struct
import random

# Draft in game coordinates in metres, with +depth towards the viewer.
def v(p):
    return Vector((p[0], -p[2], p[1]))


modules = {}
iron, zinc, black, red = "41484a", "a5a99d", "191d20", "ae3926"
ivory, brass, paint, amber = "ebe1bd", "c59454", "697b78", "ffa442"


def start(name, position):
    global kit
    kit = bpy.data.collections.new(name)
    modules[name] = kit
    instance(library, name, *position, 0)


def instance(scene, name, x, y, z, yaw, scale=1):
    ob = bpy.data.objects.new(name, None)
    ob.instance_type = "COLLECTION"
    ob.instance_collection = modules[name]
    ob.location = v((x,y,z))
    ob.rotation_euler.z = yaw
    ob.scale = (scale,)*3
    ob.empty_display_size = .1
    scene.collection.objects.link(ob)
    return ob


def box(name, p, size, color, bevel=0, tilt=0):
    bm = bmesh.new()
    block(bm, (0,0,0), (size[0],size[2],size[1]))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES")
    ob = solid(name,bm,kit,color)
    ob.location = v(p)
    ob.rotation_euler.y = -tilt
    return ob


def skin(name, rings, color, cap=True, closed=False):
    bm = bmesh.new()
    rows = [[bm.verts.new(v(p)) for p in row] for row in rings]
    if cap:
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
    for a,b in zip(rows,rows[1:]+(rows[:1] if closed else [])):
        for i in range(len(a)):
            bm.faces.new([a[i-1],a[i],b[i],b[i-1]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return solid(name,bm,kit,color)


def tube(name, points, radius, color, sides=6, closed=False):
    points = list(map(Vector,points))
    prev = None
    rings = []
    for i, p in enumerate(points):
        a = points[i-1] if i or closed else p
        b = points[(i+1)%len(points)] if closed or i+1<len(points) else p
        t = (b-a).normalized()
        if prev is None:
            prev = Vector((0,0,1) if abs(t.z)<.9 else (1,0,0))
        u = (prev-t*prev.dot(t)).normalized()
        w = t.cross(u)
        prev = u
        r = radius[i] if isinstance(radius,list) else radius
        rings.append([p+r*(cos(j*tau/sides)*u+sin(j*tau/sides)*w) for j in range(sides)])
    return skin(name,rings,color,not closed,closed)


def rod(a,b,r,c,s=6):
    return tube("Perfil", [a,b], r,c,s)


def ring(x,y,z,r,g,c,n=20):
    tube("Aro",[(x+r*cos(i*tau/n),y+r*sin(i*tau/n),z) for i in range(n)],g,c,5,True)


def disc(x,y,z,r,d,c,n=16):
    rod((x,y,z-d/2),(x,y,z+d/2),r,c,n)



navy, blue, light, stone = "192444","2157be","8acce6","a9bad1"
gold, sun, cream, ruby = "e99b31","ffda75","fff1cc","d83c38"
teal, coal, dark = "57ebf8","292037","464468"


def lathe(name, profile, color, n=12, x=0, z=0):
    return skin(name,[[(x+r*sin(a*tau/n),h,z+r*cos(a*tau/n)) for a in range(n)] for h,r in profile],color)


def plate(name, points, z, thickness, color):
    return skin(name,[[(x,y,d) for x,y in points] for d in (z-thickness/2,z+thickness/2)],color)


def radial(name, count, r, y, width, height, depth, color):
    for j in range(count):
        a = j*tau/count
        ob = box(name,(r*sin(a),y,r*cos(a)),(width,height,depth),color)
        ob.rotation_euler.z = a


# Island citadel. Each roof tier is a separate course of curved tiles.
start("forte",(-7,0,-5))
lathe("Fundação", [(-.4,2.27),(.38,2.33),(.77,1.97),(1,1.77)],navy)
lathe("Torre", [(.7,1.82),(1.35,1.56),(4.65,1.45),(5.13,1.84)],stone)
for h,r,col in [(1,1.81,cream),(1.29,1.63,dark),(3.9,1.57,cream),(4.77,1.77,navy),(5.1,1.96,gold)]:
    lathe("Moldura",[(h-.09,r-.055),(h-.024,r),(h+.097,r)],col)
for i in range(8):
    a = i*tau/8
    for r,y,w,h,c in [(1.516,2.89,.48,1.44,navy),(1.584,2.95,.238,1.08,sun),(1.63,2.88,.285,.09,navy),(1.586,2.154,.56,.137,cream)]:
        o = box("Seteira",(r*sin(a),y,r*cos(a)),(w,h,.152),c)
        o.rotation_euler.z = a
radial("Ameia",12,1.645,5.35,.5,.56,.38,cream)
for i in range(3):
    y,r = 5.31+i*.73,1.73-i*.47
    lathe("Beiral",[(y-.1,r-.21),(y,r+.11),(y+.09,r+.11)],gold)
    lathe("Telhas",[(y+.09,r+.14),(y+.29,r-.24),(y+.92,max(.035,r-.65))],blue)
lathe("Pináculo",[(7.57,.218),(7.82,.3),(8.21,.022)],sun,8)

start("velas",(-2,3,-6))
disc(0,0,0,.356,.74,navy)
disc(0,0,.401,.29,.14,gold,8)
disc(0,0,.51,.18,.11,teal,8)
for k in range(4):
    a = k*tau/4
    def turn(x,y):
        return (x*cos(a)-y*sin(a),x*sin(a)+y*cos(a))
    rod((*turn(0,.2),0),(*turn(0,2.38),0),.069,navy)
    plate("Vela",[turn(x,y) for x,y in [(.03,.42),(.49,.71),(.76,2.22),(.037,2.36)]],0,.072,cream)
    for h in (.83,1.88,2.05):
        w = .49+.27*(h-.71)/1.51
        plate("Faixa",[turn(0,h),turn(w,h),turn(w+.01,h+.09),turn(0,h+.09)],.045,.018,blue)
    rod((*turn(.49,.71),0),(*turn(.76,2.22),0),.043,gold,5)

start("astrolabio",(3,2,-6))
ring(0,0,0,1.67,.083,gold,32)
ring(0,0,0,1.46,.042,cream,28)
for i in range(12):
    a = i*tau/12
    box("Signo",(1.66*cos(a),1.66*sin(a),0),(.35,.35,.19),sun if i%3 else teal,.035,a+pi/4)
for i in range(4):
    a = i*pi/2
    rod((.37*cos(a),.37*sin(a),0),(1.41*cos(a),1.41*sin(a),0),.03,gold)
disc(0,0,0,.37,.23,navy,8)
disc(0,0,.14,.26,.14,teal,8)

start("sentinela",(-5,0,0))
lathe("Pé",[(.37,.69),(.58,.71),(.79,.5),(2.15,.385),(2.39,.61)],navy,8)
for h,r in ((.81,.56),(1.05,.53),(2.18,.51),(2.4,.642)):
    lathe("Cinta",[(h-.055,r),(h+.055,r)],gold,8)
lathe("Braseiro",[(2.39,.49),(2.74,.63),(2.82,.61)],dark,8)
lathe("Borda",[(2.69,.64),(2.81,.671)],sun,8)
for face in [-1,1]:
    plate("Escudo",[(-.365,2.18),(.365,2.18),(.33,1.46),(0,1.15),(-.33,1.46)],.45*face,.07,blue)
    box("Insígnia",(0,1.76,.506*face),(.34,.34,.06),sun,.018,pi/4)
    box("Joia",(0,1.76,.55*face),(.201,.201,.055),teal,.013,pi/4)
for s in [-1,1]:
    for j in range(3):
        x = .35+j*.08
        y = 1.1+j*.266
        plate("Pena",[(s*x,y),(s*(x+.41),y+.356),(s*(x+.53),y+.826),(s*x,y+.44)],0,.215,gold if j!=1 else sun)

start("altar",(-1.9,0,0))
lathe("Pedestal",[(.018,1.31),(.119,1.434),(.23,1.32),(.353,1.205),(.451,1.229)],navy,16)
for y,r,c in [(.13,1.414,gold),(.269,1.305,dark),(.427,1.255,gold),(.477,1.097,teal),(.488,.977,navy),(.505,.57,teal),(.527,.483,blue)]:
    lathe("Órbita",[(y-.042,r),(y,r)],c,16)
for i in range(12):
    a = tau*i/12
    o = box("Runa",(.804*sin(a),.512,.804*cos(a)),(.13,.056,.13),sun)
    o.rotation_euler.z = a+pi/4
    if i%3==0:
        lathe("Cristal",[(.25,.098),(.56,.193),(.886,.012)],teal,5,1.206*sin(a),1.206*cos(a))

start("elmo",(1,0,0))
lathe("Elmo",[(.955,.306),(1.052,.347),(1.336,.333),(1.47,.239),(1.526,.089)],stone,12)
for h,r in [(.977,.326),(1.296,.353),(1.334,.35)]:
    lathe("Friso",[(h,r),(h+.029,r)],gold)
plate("Viseira",[(-.294,1.298),(.294,1.298),(.266,1.08),(0,1.019),(-.266,1.08)],-.277,.12,navy)
for s in (-1,1):
    plate("Olho",[(s*.039,1.161),(s*.245,1.234),(s*.248,1.169),(s*.039,1.12)],-.344,.023,teal)
    for j in range(3):
        x,y=.274,1.144+j*.096
        plate("Asa",[(s*x,y),(s*(x+.092),y+.033),(s*(x+.174),y+.226),(s*x,y+.11)],.026,.076,gold if j%2==0 else sun)
plate("Nasal",[(-.057,1.32),(.057,1.32),(.038,1.078),(0,1.02),(-.038,1.078)],-.369,.069,gold)
lathe("Crista",[(1.47,.101),(1.567,.119)],gold,8)
for i in range(3):
    tube("Pluma",[(0,1.539,0),(0,1.717,.036),(0,1.79,.221),(0,1.714,.415),(0,1.462-i*.085,.538+.05*i)],
        [.067,.112,.123,.106,.011],blue if i!=1 else "509eff",6)
    for s in [-1,1]:
        box("Rebite",(s*(.061+i*.052),1.179,.317-i*.022),(.038,.038,.039),gold)

start("coroa",(2.7,0,0))
lathe("Coroa",[(1.251,.361),(1.415,.373),(1.479,.357)],gold,10)
for i in range(10):
    a = tau*i/10
    lathe("Espinho",[(1.39,.107),(1.513,.103),(1.637+.129*(i%2),.009)],sun,5,.336*sin(a),.336*cos(a))
for s in (-1,1):
    tube("Chifre",[(s*.281,1.315,0),(s*.489,1.424,0),(s*.579,1.638,0),(s*.514,1.899,-.073)],
        [.14,.116,.077,.003],coal,7)
    tube("Ponta",[(s*.565,1.687,-.014),(s*.514,1.912,-.073)],[.073,.004],sun,7)
box("Rubi",(0,1.391,-.404),(.163,.163,.091),ruby,.02,pi/4)

start("machado",(4,0,0))
lathe("Cabo",[(-.307,.064),(.883,.055)],navy,8)
for h in (-.33,.19,.497,.871):
    lathe("Anel",[(h,.081),(h+.061,.081)],gold,8)
for s in [-1,1]:
    blade = [(.041,.501),(.192,.476),(.384,.305),(.483,.581),(.462,.856),(.37,1.035),(.246,.84),(.041,.785)]
    plate("Gume",[(s*x,y) for x,y in blade],0,.077,teal)
    plate("Lâmina",[(s*x*.815,.659+(y-.659)*.763) for x,y in blade],0,.099,dark)
    plate("Filete",[(s*.08,.626),(s*.323,.56),(s*.237,.657),(s*.301,.752)],0,.111,sun)
box("Núcleo",(0,.654,0),(.199,.199,.142),gold,.015,pi/4)
start("cajado",(5.4,0,0))
lathe("Haste",[(-.312,.038),(-.241,.071),(.57,.044),(.677,.117)],gold,8)
for s in [-1,1]:
    tube("Crescente",[(0,.56,0),(s*.265,.704,0),(s*.32,.939,0),(s*.201,1.162,0)],
         [.076,.084,.047,.004],sun,6)
lathe("Âmbar",[(.652,.016),(.926,.187),(1.242,.005)],teal,6)

display = bpy.data.scenes.new("Travessia")
display.frame_start=1
display.frame_end=121
display.render.fps=24
for s in [-1,1]:
    instance(display,"forte",s*9,-2.9,-6,0)
    wheel = instance(display,"velas" if s<0 else "astrolabio",s*9,.36,-4.01,0)
    for f in range(1,122,10):
        wheel.rotation_euler.y = s*tau*(f-1)/120
        wheel.keyframe_insert(data_path="rotation_euler",frame=f)
    for z in (-12,0,12):
        instance(display,"sentinela",s*5,0,z,0)
    instance(display,"altar",s*2.2,0,-6.5,0)
    weapon = instance(display,"machado" if s<0 else "cajado",s*2.2,1.2,-6.5,0,1.55)
    for f in range(1,122,5):
        t=tau*(f-1)/120
        weapon.location.z=1.15+.15*sin(3*t)
        weapon.rotation_euler.z=.73*sin(2*t)
        weapon.keyframe_insert(data_path="location",frame=f)
        weapon.keyframe_insert(data_path="rotation_euler",frame=f)
deck=bmesh.new()
block(deck,(0,0,-.441),(9.9,32,.87))
solid("Ponte de referência",deck,display.collection,stone)
bpy.context.view_layer.update()

# Export one material per triangle.
import zlib


def export_module(collection):
    verts, tris, palette = [], [], []
    deps = bpy.context.evaluated_depsgraph_get()
    for original in collection.objects:
        obj = original.evaluated_get(deps)
        mesh = obj.to_mesh()
        mesh.calc_loop_triangles()
        offset = len(verts)
        for vertex in mesh.vertices:
            p = (obj.matrix_world @ vertex.co) - collection.instance_offset
            verts.append(tuple(round(1000*k) for k in (p.x,p.z,-p.y)))
        for tri in mesh.loop_triangles:
            code = mesh.materials[tri.material_index].name
            if len(code) != 6 or any(c not in '0123456789abcdefABCDEF' for c in code):
                raise ValueError("Use material names in RRGGBB: " + code)
            if code not in palette:
                palette.append(code)
            tris.append((*[offset+j for j in tri.vertices],palette.index(code)))
        obj.to_mesh_clear()
    assert 0<len(tris)<5000
    blob = struct.pack("<HHB",len(verts),len(tris),len(palette))
    blob += bytes.fromhex("".join(palette))
    blob += b"".join(struct.pack("<hhh",*p) for p in verts)
    blob += b"".join(struct.pack("<HHHB",*tri) for tri in tris)
    print("MESH",collection.name,len(verts),len(tris),len(blob))
    return base64.b64encode(zlib.compress(blob,9)).decode("ascii")


def write_meshes(modules):
    bpy.context.view_layer.update()
    packed = {name:export_module(kit) for name,kit in modules.items()}
    source = "// Generated by art/legion.py.\nexport default " + json.dumps(packed,indent=2) + ";\n"
    Path("legionData.js").write_text(source,encoding="utf8")



write_meshes(modules)

# Expose the source meshes directly in the workshop. The instance offset
# cancels the display translation in the Travessia scene.
for preview in list(library.objects):
    collection = preview.instance_collection
    shift = preview.location.copy()
    collection.instance_offset = shift
    for obj in collection.objects:
        obj.location += shift
    library.collection.children.link(collection)
    bpy.data.objects.remove(preview, do_unlink=True)


for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = "MATERIAL"
            space.shading.show_cavity = True
            space.region_3d.view_distance = 18
bpy.ops.wm.save_as_mainfile(filepath=str(Path("Rush-Legion.blend").resolve()), compress=True)
