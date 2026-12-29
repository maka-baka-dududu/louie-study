import math
import os
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b))


def make_mat(name, color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0, coat=0.0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color[:3], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission[:3], 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def set_smooth(obj, smooth=True):
    if obj.type != "MESH":
        return
    obj.data.polygons.foreach_set("use_smooth", [smooth] * len(obj.data.polygons))
    obj.data.update()


def add_empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    emp = bpy.data.objects.new(name, None)
    emp.location = loc
    emp.rotation_euler = rot
    bpy.context.scene.collection.objects.link(emp)
    if parent:
        emp.parent = parent
    return emp


def create_mesh_obj(name, bm, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    set_smooth(obj, smooth)
    return obj


def bm_box(sx, sy, sz, bevel=0.0, segs=2, center=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def bm_cyl(r1, r2, depth, segs=20, center=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    if rot != (0, 0, 0):
        bmesh.ops.transform(bm, matrix=Euler(rot).to_matrix().to_4x4(), verts=bm.verts)
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def bm_sphere(rx, ry, rz, segs=18, rings=12, center=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=min(segs,16), v_segments=min(rings,10), radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def bm_limb(p0, p1, r0, r1, segs=14):
    """Create a smooth tapered rounded limb exactly connecting 3D points p0 -> p1."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return bm_sphere(r0, r0, r0, segs=segs, rings=8, center=p0)
    bm = bmesh.new()
    # Build tapered cylinder + hemisphere caps along local +Z from 0 to length
    rings = [
        (0.0, r0 * 0.55, -r0 * 0.72),
        (0.0, r0 * 0.90, -r0 * 0.35),
        (0.0, r0, 0.0),
        (0.35, r0 * 0.65 + r1 * 0.35, length * 0.35),
        (0.70, r0 * 0.30 + r1 * 0.70, length * 0.70),
        (1.0, r1, length),
        (1.0, r1 * 0.88, length + r1 * 0.35),
        (1.0, r1 * 0.50, length + r1 * 0.70),
    ]
    vert_rings = []
    for _, rad, z in rings:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new((math.cos(a) * rad, math.sin(a) * rad, z)))
        vert_rings.append(ring)
    # Bottom cap center & top cap center
    bot_c = bm.verts.new((0, 0, -r0 * 0.90))
    top_c = bm.verts.new((0, 0, length + r1 * 0.88))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((bot_c, vert_rings[0][ni], vert_rings[0][i]))
        bm.faces.new((top_c, vert_rings[-1][i], vert_rings[-1][ni]))
    for r_i in range(len(vert_rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((vert_rings[r_i][i], vert_rings[r_i][ni], vert_rings[r_i + 1][ni], vert_rings[r_i + 1][i]))
    # Align +Z to diff direction and translate to v0
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    mat = Matrix.Translation(v0) @ quat.to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    return bm


def bm_torus(major_r, minor_r, maj_segs=36, min_segs=10, center=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    verts_grid = []
    for i in range(maj_segs):
        theta = 2.0 * math.pi * i / maj_segs
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(min_segs):
            phi = 2.0 * math.pi * j / min_segs
            cp, sp = math.cos(phi), math.sin(phi)
            x = (major_r + minor_r * cp) * ct
            y = (major_r + minor_r * cp) * st
            z = minor_r * sp
            ring.append(bm.verts.new((x, y, z)))
        verts_grid.append(ring)
    for i in range(maj_segs):
        ni = (i + 1) % maj_segs
        for j in range(min_segs):
            nj = (j + 1) % min_segs
            bm.faces.new((verts_grid[i][j], verts_grid[ni][j], verts_grid[ni][nj], verts_grid[i][nj]))
    if rot != (0, 0, 0):
        bmesh.ops.transform(bm, matrix=Euler(rot).to_matrix().to_4x4(), verts=bm.verts)
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def bm_hair_cap(rx, ry, rz, back_drop=0.0, side_drop=0.0, bang_tilt=0.0, segs=22, rings=14, center=(0, 0, 0.132)):
    """Sculpt a sleek fitted hair helmet hugging the cranium with natural forehead hairline."""
    # Vary the edge of the hair from nape to forehead, with combed ridges
    # flowing over the crown. Blend the nape out to the long hair silhouette.
    bm=bmesh.new()
    previous=None
    n=36
    for row in range(11):
        section=[]
        u=row/10
        for i in range(n):
            angle=2*math.pi*i/n
            nx,ny=math.cos(angle),math.sin(angle)
            front=min(1,max(0,(-ny-.18)*2.35))
            edge=2.14+.33*ny+.036*math.sin(7*angle)
            edge+=front*(1.17-edge-.77*bang_tilt*nx)
            arc=.015+edge*u
            ridge=.005*math.sin(14*angle+2.6*u)+.002*math.cos(9*angle-2*u)
            radial=math.sin(arc)*(1+.035*(1-u))+ridge*6*u
            volume=max(0,-math.cos(arc))*max(back_drop,side_drop)*.81
            x=nx*rx*(radial+volume*2.6) + bang_tilt*.093*(1-u)
            y=ny*ry*(radial+volume*2.7)+.009*u
            z=rz*math.cos(arc)+.022*(1-u)**2-volume
            pt=Vector((x,y,z))+Vector(center)
            section.append(bm.verts.new(pt))
        if previous:
            for i in range(n):
                j=(i+1)%n
                bm.faces.new((previous[i],section[i],section[j],previous[j]))
        else:
            bm.faces.new(section)
        previous=section
    inner=[bm.verts.new(v.co*.89+Vector(center)*.11) for v in previous]
    for i in range(n):
        j=(i+1)%n
        bm.faces.new((previous[i],inner[i],inner[j],previous[j]))
    bm.faces.new(inner[::-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return bm


def build_materials():
    M = {}
    M["floor_dark"] = make_mat("Floor_Obsidian", hex_rgb("#181716"), roughness=0.34, metallic=0.14, coat=0.3)
    M["floor_inset"] = make_mat("Floor_Slate", hex_rgb("#232120"), roughness=0.46, metallic=0.08)
    M["floor_carpet"] = make_mat("Floor_PodMat", hex_rgb("#282522"), roughness=0.76, metallic=0.02)
    M["brass"] = make_mat("Brass_Gold", hex_rgb("#d6b26a"), roughness=0.24, metallic=0.88, coat=0.25)
    M["brass_glow"] = make_mat("Brass_Glow", hex_rgb("#f5d68c"), roughness=0.22, metallic=0.35, emission=hex_rgb("#f0c469"), emission_strength=1.9)
    M["wall_dark"] = make_mat("Wall_Dark", hex_rgb("#1b1a19"), roughness=0.50, metallic=0.12)
    M["wall_wood"] = make_mat("Wall_Walnut", hex_rgb("#543b28"), roughness=0.44, metallic=0.04)
    M["desk_top"] = make_mat("Desk_Top", hex_rgb("#2b2927"), roughness=0.32, metallic=0.14, coat=0.22)
    M["desk_frame"] = make_mat("Desk_Frame", hex_rgb("#16171a"), roughness=0.34, metallic=0.78)
    M["chrome"] = make_mat("Chrome_Metal", hex_rgb("#c8ccd4"), roughness=0.18, metallic=0.92)
    M["glass"] = make_mat("Arch_Glass", hex_rgb("#5a82a6"), roughness=0.08, metallic=0.12, alpha=0.22, coat=0.6)
    M["holo_surface"] = make_mat("Holo_ObsidianGlass", hex_rgb("#161820"), roughness=0.14, metallic=0.35, coat=0.7)
    M["holo_glass"] = make_mat("Holo_Glass", hex_rgb("#f5d790"), roughness=0.12, metallic=0.15, emission=hex_rgb("#eab85c"), emission_strength=1.4, alpha=0.42)
    M["chair_leather"] = make_mat("Chair_Leather", hex_rgb("#292727"), roughness=0.44, metallic=0.06)
    M["monitor_body"] = make_mat("Monitor_Body", hex_rgb("#17181d"), roughness=0.30, metallic=0.55)
    M["keyboard"] = make_mat("Keyboard_Mat", hex_rgb("#22242a"), roughness=0.45, metallic=0.2)
    M["plant_pot"] = make_mat("Plant_Pot", hex_rgb("#252321"), roughness=0.48, metallic=0.15)
    M["leaf_1"] = make_mat("Leaf_Green1", hex_rgb("#2d6245"), roughness=0.46, metallic=0.02)
    M["leaf_2"] = make_mat("Leaf_Green2", hex_rgb("#3f7f59"), roughness=0.42, metallic=0.02)
    M["ceramic_white"] = make_mat("Ceramic_White", hex_rgb("#ece7dc"), roughness=0.22, metallic=0.02)
    M["coffee"] = make_mat("Coffee_Dark", hex_rgb("#382012"), roughness=0.15, metallic=0.0)
    M["paper"] = make_mat("Paper_Warm", hex_rgb("#ebe6da"), roughness=0.75, metallic=0.0)
    M["skin_light"] = make_mat("Skin_WarmLight", hex_rgb("#f2cab0"), roughness=0.50, metallic=0.0)
    M["skin_mid"] = make_mat("Skin_WarmMid", hex_rgb("#e6b696"), roughness=0.50, metallic=0.0)
    M["skin_tan"] = make_mat("Skin_WarmTan", hex_rgb("#d9a382"), roughness=0.52, metallic=0.0)
    M["eye_dark"] = make_mat("Eye_Dark", hex_rgb("#161414"), roughness=0.10, metallic=0.0, coat=0.75)
    M["eye_white"] = make_mat("Eye_White", hex_rgb("#faf8f5"), roughness=0.2, metallic=0.0)
    M["lip_soft"] = make_mat("Lip_Soft", hex_rgb("#cc8070"), roughness=0.45, metallic=0.0)
    M["hair_black"] = make_mat("Hair_Black", hex_rgb("#1c1b20"), roughness=0.38, metallic=0.08)
    M["hair_brown"] = make_mat("Hair_Brown", hex_rgb("#483022"), roughness=0.42, metallic=0.05)
    M["hair_chestnut"] = make_mat("Hair_Chestnut", hex_rgb("#6e422c"), roughness=0.42, metallic=0.05)
    M["pants_dark"] = make_mat("Pants_Dark", hex_rgb("#22252b"), roughness=0.64, metallic=0.02)
    M["pants_navy"] = make_mat("Pants_Navy", hex_rgb("#222d44"), roughness=0.60, metallic=0.02)
    M["pants_khaki"] = make_mat("Pants_Khaki", hex_rgb("#7c6a56"), roughness=0.66, metallic=0.02)
    M["shirt_white"] = make_mat("Shirt_White", hex_rgb("#ebe7df"), roughness=0.56, metallic=0.0)
    M["shoe_dark"] = make_mat("Shoe_Dark", hex_rgb("#1a1919"), roughness=0.32, metallic=0.08)
    M["shoe_white"] = make_mat("Shoe_White", hex_rgb("#dcd8d0"), roughness=0.40, metallic=0.02)
    M["sky_backdrop"] = make_mat("Sky_Backdrop", hex_rgb("#0c111d"), roughness=0.85, metallic=0.05)
    M["skyline_glow"] = make_mat("Skyline_Window", hex_rgb("#f7dc9e"), roughness=0.25, emission=hex_rgb("#e8be6e"), emission_strength=1.5)
    M["skyline_cool"] = make_mat("Skyline_CoolWin", hex_rgb("#8ebdf5"), roughness=0.25, emission=hex_rgb("#6ea4e8"), emission_strength=1.1)
    M["city_sil"] = make_mat("City_Building", hex_rgb("#131826"), roughness=0.55, metallic=0.22)
    return M


def build_employee_avatar(emp_id, spec, M, parent, standing=False):
    """
    Build a polished stylized-human employee with exact vector-aligned joints:
      Emp_<id>_Root -> Emp_<id>_Torso -> {Emp_<id>_Head, Emp_<id>_ArmL, Emp_<id>_ArmR}
    Local orientation: character faces -Y (toward desk / CEO camera).
    """
    skin = M[spec["skin"]]
    hair = M[spec["hair"]]
    top_mat = make_mat(f"Outfit_{emp_id}", hex_rgb(spec["outfit"]), roughness=0.48, metallic=0.06)
    trim_mat = make_mat(f"Trim_{emp_id}", hex_rgb(spec["accent"]), roughness=0.28, metallic=0.35,
                        emission=hex_rgb(spec["accent"]), emission_strength=0.55)
    pants = M[spec["pants"]]
    shoes = M[spec.get("shoes", "shoe_dark")]

    root = add_empty(f"Emp_{emp_id}_Root", loc=spec.get("char_offset", (0, 0, 0)), parent=parent)
    hip_z = 0.90 if standing else 0.51

    # --- Legs (exact vector limbs!) ---
    if standing:
        bm = bm_sphere(0.165, 0.115, 0.095, segs=16, rings=10, center=(0, 0, hip_z))
        create_mesh_obj(f"Emp_{emp_id}_Pelvis", bm, pants, parent=root)
        for side, lx in (("L", -0.095), ("R", 0.095)):
            bm = bm_limb((lx, 0.0, hip_z - 0.02), (lx, -0.01, 0.48), 0.078, 0.062, segs=14)
            create_mesh_obj(f"Emp_{emp_id}_Thigh{side}", bm, pants, parent=root)
            bm = bm_limb((lx, -0.01, 0.48), (lx, 0.01, 0.09), 0.060, 0.048, segs=14)
            create_mesh_obj(f"Emp_{emp_id}_Shin{side}", bm, pants, parent=root)
            bm = bm_sphere(0.056, 0.12, 0.042, segs=12, rings=8, center=(lx, -0.042, 0.042))
            create_mesh_obj(f"Emp_{emp_id}_Shoe{side}", bm, shoes, parent=root)
    else:
        bm = bm_sphere(0.17, 0.125, 0.092, segs=16, rings=10, center=(0, 0.01, hip_z))
        create_mesh_obj(f"Emp_{emp_id}_Pelvis", bm, pants, parent=root)
        for side, lx in (("L", -0.095), ("R", 0.095)):
            knee = (lx, -0.34, hip_z - 0.02)
            ankle = (lx, -0.36, 0.08)
            bm = bm_limb((lx, -0.01, hip_z), knee, 0.078, 0.064, segs=14)
            create_mesh_obj(f"Emp_{emp_id}_Thigh{side}", bm, pants, parent=root)
            bm = bm_limb(knee, ankle, 0.060, 0.046, segs=14)
            create_mesh_obj(f"Emp_{emp_id}_Shin{side}", bm, pants, parent=root)
            bm = bm_sphere(0.054, 0.115, 0.048, segs=12, rings=8, center=(lx, -0.405, 0.047))
            create_mesh_obj(f"Emp_{emp_id}_Shoe{side}", bm, shoes, parent=root)

    # --- Torso Pivot (breathing / leaning) ---
    torso = add_empty(f"Emp_{emp_id}_Torso", loc=(0, 0.01, hip_z + 0.03), parent=root)

    # Tailored sculpted jacket torso (broad shoulders tapering neatly to waist, flattened chest depth)
    bm = bm_limb((0, 0, 0.02), (0, 0, 0.412), 0.155, 0.192, segs=20)
    for v in bm.verts:
        v.co.y *= 0.65
        if v.co.z>.412: v.co.z=.412+(v.co.z-.412)*.54
    create_mesh_obj(f"Emp_{emp_id}_Chest", bm, top_mat, parent=torso)

    # Clean flush inner shirt V-collar at top of chest (high contrast on light blazers too!)
    inner_mat = M["desk_frame"] if spec.get("dark_inner") else M["shirt_white"]
    bm = bm_limb((0, -0.082, 0.28), (0, -0.078, 0.47), 0.032, 0.064, segs=14)
    for v in bm.verts:
        v.co.y *= 0.65
    create_mesh_obj(f"Emp_{emp_id}_ShirtV", bm, inner_mat, parent=torso)

    # Subtle glowing executive ID pin on left chest
    bm = bm_box(0.046, 0.014, 0.062, bevel=0.004, segs=1, center=(0.082, -0.118, 0.34))
    create_mesh_obj(f"Emp_{emp_id}_Badge", bm, trim_mat, parent=torso)

    # Subtle collar ring / scarf rim around base of neck
    bm = bm_torus(0.068, 0.014, maj_segs=20, min_segs=8, center=(0, -0.005, 0.475), rot=(0.14, 0, 0))
    create_mesh_obj(f"Emp_{emp_id}_Collar", bm, trim_mat if spec.get("accent_collar") else top_mat, parent=torso)

    # Neck
    bm = bm_limb((0, 0, 0.47), (0, 0, 0.56), 0.052, 0.048, segs=14)
    create_mesh_obj(f"Emp_{emp_id}_Neck", bm, skin, parent=torso)

    # --- Head Pivot ---
    head = add_empty(f"Emp_{emp_id}_Head", loc=(0, 0, 0.57), parent=torso)

    head.scale=(.881,.881,.881)
    # Refined sculpted stylized human head with soft cheek & chin taper
    bm = bm_sphere(0.126, 0.134, 0.148, segs=22, rings=14, center=(0, 0, 0.128))
    for v in bm.verts:
        if v.co.z < 0.10:
            t = max(0.0, (0.10 - v.co.z) / 0.15)
            v.co.x *= (1.0 - 0.24 * t)
            v.co.y *= (1.0 - 0.14 * t)
    create_mesh_obj(f"Emp_{emp_id}_Skull", bm, skin, parent=head)

    # Ears
    for s in (-1, 1):
        bm = bm_sphere(0.022, 0.028, 0.038, segs=10, rings=8, center=(s * 0.124, 0.005, 0.122))
        create_mesh_obj(f"Emp_{emp_id}_Ear_{s}", bm, skin, parent=head)

    # Refined nose, expressive eyes with specular glint, clean eyebrows, gentle smile
    bm = bm_sphere(0.014, 0.022, 0.022, segs=10, rings=6, center=(0, -0.133, 0.114))
    create_mesh_obj(f"Emp_{emp_id}_Nose", bm, skin, parent=head)
    for s in (-1, 1):
        bm = bm_sphere(0.017, 0.011, 0.019, segs=12, rings=8, center=(s * 0.045, -0.124, 0.138))
        create_mesh_obj(f"Emp_{emp_id}_Eye_{s}", bm, M["eye_dark"], parent=head)
        bm = bm_sphere(0.005, 0.004, 0.005, segs=6, rings=5, center=(s * 0.041, -0.133, 0.144))
        create_mesh_obj(f"Emp_{emp_id}_EyeSpec_{s}", bm, M["eye_white"], parent=head)
        bm = bm_box(0.034, 0.009, 0.007, bevel=0.003, segs=1, center=(s * 0.046, -0.128, 0.168))
        create_mesh_obj(f"Emp_{emp_id}_Brow_{s}", bm, hair, parent=head)
    bm = bm_sphere(0.024, 0.008, 0.006, segs=8, rings=5, center=(0, -0.127, 0.072))
    create_mesh_obj(f"Emp_{emp_id}_Mouth", bm, M["lip_soft"], parent=head)

    # Sculpted fitted hair helmet (zero floating spheres!)
    hstyle = spec.get("hair_style", "short")
    if hstyle == "muse_bob":
        bm = bm_hair_cap(0.140, 0.148, 0.158, back_drop=0.14, side_drop=0.12, bang_tilt=0.14)
        create_mesh_obj(f"Emp_{emp_id}_Hair", bm, hair, parent=head)
        # Sleek gold executive hairpin tucked cleanly along right temple
        bm = bm_box(0.036, 0.012, 0.009, bevel=0.003, segs=1, center=(0.088, -0.095, 0.195))
        bmesh.ops.transform(bm, matrix=Euler((0, -0.25, 0.45)).to_matrix().to_4x4(), verts=bm.verts)
        create_mesh_obj(f"Emp_{emp_id}_GoldPin", bm, M["brass_glow"], parent=head)
    elif hstyle == "waves":
        bm = bm_hair_cap(0.142, 0.150, 0.160, back_drop=0.18, side_drop=0.14, bang_tilt=-0.12)
        create_mesh_obj(f"Emp_{emp_id}_Hair", bm, hair, parent=head)
    elif hstyle == "ponytail":
        bm = bm_hair_cap(0.136, 0.144, 0.154, back_drop=0.02, side_drop=0.0, bang_tilt=0.08)
        create_mesh_obj(f"Emp_{emp_id}_Hair", bm, hair, parent=head)
        bm = bm_limb((0, 0.135, 0.185), (0, 0.24, 0.05), 0.044, 0.022, segs=12)
        create_mesh_obj(f"Emp_{emp_id}_Ponytail", bm, hair, parent=head)
        bm = bm_torus(0.036, 0.010, maj_segs=16, min_segs=6, center=(0, 0.14, 0.18), rot=(0.8, 0, 0))
        create_mesh_obj(f"Emp_{emp_id}_HairTie", bm, trim_mat, parent=head)
    elif hstyle == "swept":
        bm = bm_hair_cap(0.138, 0.146, 0.164, back_drop=0.0, side_drop=0.0, bang_tilt=0.18)
        create_mesh_obj(f"Emp_{emp_id}_Hair", bm, hair, parent=head)
    else:
        bm = bm_hair_cap(0.136, 0.144, 0.156, back_drop=0.0, side_drop=0.0, bang_tilt=-0.15)
        create_mesh_obj(f"Emp_{emp_id}_Hair", bm, hair, parent=head)

    if emp_id in ("workbuddy","trae"):
        bm=bm_torus(.15,.013,24,6,rot=(math.pi*.5,0,0),center=(0,.005,.162))
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<.152],context='VERTS')
        create_mesh_obj('Headband',bm,M['graphite'],parent=head)
        for side in [-1,1]:
            for material,r,dx in [('mesh',.069,.144),('alloy',.057,.169),('graphite',.046,.175)]:
                bm=bm_cyl(r,r,.029,14,center=(side*dx,.004,.132),rot=(0,math.pi*.5,0))
                create_mesh_obj('Headphone',bm,M[material],parent=head,smooth=False)
    # Signature accessories
    acc = spec.get("accessory", "")
    if acc in ("glasses_rect", "glasses_round"):
        for s in (-1, 1):
            bm = bm_torus(0.031, 0.004, maj_segs=18 if acc == "glasses_round" else 4, min_segs=6,
                          center=(s * 0.045, -0.139, 0.138), rot=(math.pi * 0.5, 0, math.pi * 0.25 if acc == "glasses_rect" else 0))
            create_mesh_obj(f"Emp_{emp_id}_Glass_{s}", bm, M["brass"] if acc == "glasses_round" else M["desk_frame"], parent=head)
        bm = bm_box(0.028, 0.005, 0.005, center=(0, -0.141, 0.141))
        create_mesh_obj(f"Emp_{emp_id}_GlassBridge", bm, M["brass"], parent=head)
    elif acc == "earpiece":
        bm = bm_sphere(0.016, 0.020, 0.028, segs=10, rings=6, center=(0.132, -0.012, 0.122))
        create_mesh_obj(f"Emp_{emp_id}_Earpiece", bm, trim_mat, parent=head)
        bm = bm_limb((0.128, -0.02, 0.112), (0.068, -0.112, 0.082), 0.004, 0.003, segs=6)
        create_mesh_obj(f"Emp_{emp_id}_MicBoom", bm, M["brass"], parent=head)
    elif acc == "headphones" and emp_id!="trae":
        bm = bm_torus(0.095, 0.012, maj_segs=24, min_segs=8, center=(0, -0.008, 0.49))
        create_mesh_obj(f"Emp_{emp_id}_HPBand", bm, M["desk_frame"], parent=torso)
        for s in (-1, 1):
            bm = bm_cyl(0.032, 0.032, 0.024, segs=14, center=(s * 0.094, -0.045, 0.478), rot=(0, math.pi * 0.5, 0))
            create_mesh_obj(f"Emp_{emp_id}_HPCup_{s}", bm, trim_mat, parent=torso)

    # --- EXACT JOINT-ALIGNED ARMS (Shoulder -> Elbow -> Wrist -> Hand!) ---
    for side, s in (("L", -1.0), ("R", 1.0)):
        arm = add_empty(f"Emp_{emp_id}_Arm{side}", loc=(s * 0.185, 0.0, 0.405), parent=torso)
        if standing:
            # Muse poised commanding gesture above the holographic console!
            p_sh = (0.0, 0.0, 0.0)
            p_el = (s * 0.06, -0.07, -0.22)
            p_wr = (-s * 0.03, -0.30, -0.20)
            p_hd = (-s * 0.05, -0.35, -0.195)
        else:
            # Seated natural typing pose resting directly over keyboard!
            p_sh = (0.0, 0.0, 0.0)
            p_el = (s * 0.055, -0.06, -0.20)
            p_wr = (-s * 0.065, -0.34, -0.185)
            p_hd = (-s * 0.085, -0.39, -0.19)

        bm = bm_limb(p_sh, p_el, 0.052, 0.042, segs=12)
        create_mesh_obj(f"Emp_{emp_id}_UpperArm{side}", bm, top_mat, parent=arm)
        bm = bm_limb(p_el, p_wr, 0.041, 0.032, segs=12)
        create_mesh_obj(f"Emp_{emp_id}_Forearm{side}", bm, top_mat, parent=arm)
        bm = bm_sphere(0.032, 0.044, 0.022, segs=10, rings=8, center=p_hd)
        create_mesh_obj(f"Emp_{emp_id}_Hand{side}", bm, skin, parent=arm)

        for finger in range(4):
            bm=bm_sphere(.0074,.021,.007,6,4,center=(p_hd[0]+.014*(finger-1.5),p_hd[1]-.036,p_hd[2]-.009))
            create_mesh_obj('Finger',bm,skin,parent=arm)
        bm=bm_limb(p_wr,tuple(p_wr[k]*.56+p_el[k]*.44 for k in range(3)),.034,.036,8)
        create_mesh_obj('SleeveEnd',bm,top_mat,parent=arm)
    return root


def build_chair(emp_id, M, parent):
    chair = add_empty(f"Chair_{emp_id}", loc=(0, 0.06, 0), parent=parent)
    bm = bm_cyl(0.036, 0.030, 0.38, segs=12, center=(0, 0, 0.23))
    create_mesh_obj(f"Chair_{emp_id}_Stem", bm, M["chrome"], parent=chair)
    for i in range(5):
        a = i * 2.0 * math.pi / 5.0
        bm = bm_box(0.038, 0.27, 0.03, bevel=0.008, segs=1)
        bmesh.ops.transform(bm, matrix=Euler((0, 0, -a)).to_matrix().to_4x4(), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(math.sin(a) * 0.135, math.cos(a) * 0.135, 0.055), verts=bm.verts)
        create_mesh_obj(f"Chair_{emp_id}_Leg_{i}", bm, M["desk_frame"], parent=chair)
        bm = bm_cyl(.027,.027,.038,9,center=(math.sin(a)*.26,math.cos(a)*.26,.027),rot=(0,math.pi/2,-a))
        create_mesh_obj(f"Chair_{emp_id}_Wheel_{i}", bm, M["desk_frame"], parent=chair)
    bm = bm_box(0.48, 0.46, 0.08, bevel=0.028, segs=2, center=(0, -0.02, 0.43))
    create_mesh_obj(f"Chair_{emp_id}_Seat", bm, M["chair_leather"], parent=chair)
    bm = bm_box(0.462, 0.064, 0.547, bevel=0.031, segs=3, center=(0, 0.20, 0.74))
    for v in bm.verts:
        v.co.y += .10*(v.co.z-.49)-.86*v.co.x**2
        v.co.x *= 1.0-.28*(v.co.z-.51)
    create_mesh_obj(f"Chair_{emp_id}_Back", bm, M["chair_leather"], parent=chair)
    bm = bm_box(0.064, 0.048, 0.369, bevel=0.019, segs=2, center=(0, 0.266, 0.572))
    create_mesh_obj(f"Chair_{emp_id}_Spine", bm, M["brass"], parent=chair)
    for s in (-1, 1):
        bm = bm_box(0.026, 0.045, 0.385, bevel=0.01, segs=1,center=(s*.19,.221,.785))
        create_mesh_obj('frame',bm,M['alloy'],parent=chair)
        bm=bm_box(.206,.05,.03,bevel=.009,segs=1,center=(s*.095,.246,.715))
        create_mesh_obj('support',bm,M['alloy'],parent=chair)
        bm = bm_box(0.048, 0.28, 0.03, bevel=0.01, segs=1, center=(s * 0.265, -0.01, 0.61))
        create_mesh_obj(f"Chair_{emp_id}_Arm_{s}", bm, M["chair_leather"], parent=chair)
        bm = bm_cyl(0.016, 0.016, 0.19, segs=8, center=(s * 0.265, 0.03, 0.51))
        create_mesh_obj(f"Chair_{emp_id}_ArmPost_{s}", bm, M["chrome"], parent=chair)


def bake_contact():
    """Short-range diffuse visibility on articulated rigid parts, in linear RGB.
    Bake local joint shading in the neutral seated pose.
    The large planes use a separate run-time contact map for movable stations.
    """
    from mathutils.bvhtree import BVHTree
    import numpy as np
    bpy.context.view_layer.update()
    def opaque(o):
        return o.type=='MESH' and o.active_material.name not in ('glass','film','lamp','down','ceiling','carpet','tile')
    meshes=[o for o in bpy.context.scene.objects if opaque(o)]
    vertices,faces=[],[]
    for o in meshes:
        start=len(vertices)
        world=o.matrix_world
        vertices.extend(world@v.co for v in o.data.vertices)
        faces.extend(tuple(start+i for i in f.vertices) for f in o.data.polygons)
    bvh=BVHTree.FromPolygons(vertices,faces)
    directions=[]
    for i in range(48):
        z=2*(i+.5)/48-1
        r=math.sqrt(1-z*z)
        directions.append(Vector((math.cos(i*2.4)*r, math.sin(i*2.4)*r,z)))
    for obj in meshes:
        if obj.parent and obj.parent.name=='Envelope':continue
        mesh=obj.data
        xform=obj.matrix_world
        norm=xform.to_3x3().inverted().transposed()
        col=mesh.color_attributes.new(name='Ambient',type='BYTE_COLOR',domain='POINT')
        data=np.ones((len(mesh.vertices),4),dtype=np.float32)
        for i,v in enumerate(mesh.vertices):
            n=(norm@v.normal).normalized()
            p=xform@v.co+n*.003
            vis=0
            for d in directions:
                cosine=n.dot(d)
                if cosine<.05:continue
                hit=bvh.ray_cast(p,d,.64)[3]
                if hit is not None:vis+=cosine*(1-hit/.64)**2
            data[i,:3]=max(.26,1-vis*.068)
        col.data.foreach_set('color',data.ravel())
        mesh.color_attributes.active_color=col


def build_all():
    clear_scene()
    M = build_materials()

    muse_spec = {
        "skin": "skin_light",
        "hair": "hair_black",
        "hair_style": "muse_bob",
        "outfit": "#eee6d6",
        "accent": "#f0c46c",
        "accent_collar": True,
        "dark_inner": True,
        "pants": "pants_dark",
        "shoes": "shoe_dark",
        "accessory": "earpiece",
        "char_offset": (0.0, 0.65, 0.26),
    }

    specialists = [
        ("trae", {
            "pos": (-3.25, 2.70, 0.0), "yaw": 0.34, "mon_side": -1,
            "skin": "skin_light", "hair": "hair_black", "hair_style": "short",
            "outfit": "#25665e", "accent": "#3be0b8", "pants": "pants_dark", "shoes": "shoe_white",
            "accessory": "headphones", "prop": "trae",
        }),
        ("antigravity", {
            "pos": (-4.65, 0.15, 0.0), "yaw": 0.56, "mon_side": -1,
            "skin": "skin_mid", "hair": "hair_black", "hair_style": "swept",
            "outfit": "#272f52", "accent": "#7b8cff", "pants": "pants_navy", "shoes": "shoe_dark",
            "accessory": "earpiece", "prop": "antigravity",
        }),
        ("codex", {
            "pos": (-3.20, -2.45, 0.0), "yaw": 0.42, "mon_side": -1,
            "skin": "skin_light", "hair": "hair_brown", "hair_style": "short",
            "outfit": "#1e3d36", "accent": "#32d48f", "pants": "pants_dark", "shoes": "shoe_white",
            "accessory": "glasses_rect", "prop": "codex",
        }),
        ("gemini", {
            "pos": (3.25, 2.70, 0.0), "yaw": -0.34, "mon_side": 1,
            "skin": "skin_light", "hair": "hair_brown", "hair_style": "waves",
            "outfit": "#3b306b", "accent": "#58a6ff", "pants": "pants_navy", "shoes": "shoe_dark",
            "accessory": "glasses_round", "prop": "gemini",
        }),
        ("workbuddy", {
            "pos": (4.65, 0.15, 0.0), "yaw": -0.56, "mon_side": 1,
            "skin": "skin_mid", "hair": "hair_chestnut", "hair_style": "short",
            "outfit": "#8c5a30", "accent": "#f5a542", "pants": "pants_khaki", "shoes": "shoe_dark",
            "accessory": "", "prop": "workbuddy",
        }),
        ("google_media", {
            "pos": (3.20, -2.45, 0.0), "yaw": -0.42, "mon_side": 1,
            "skin": "skin_tan", "hair": "hair_black", "hair_style": "ponytail",
            "outfit": "#6e2742", "accent": "#ff5e9c", "pants": "pants_dark", "shoes": "shoe_white",
            "accessory": "glasses_round", "prop": "google_media",
        }),
    ]
    # Architectural axis X,Z and height in metres; Blender Y is -Z.
    import random
    rand = random.Random(352)
    palette = dict(
        plaster='f8f7f3', ceiling='e6e6e4', tile='dcdedc', carpet='a6b1b5',
        shell='f2f3f2', ceramic='fcfbf7', stone='e8e5df', snow='ffffff',
        ash='ddd0b9', oak='cfb393', walnut='967156', mesh='41515e',
        film='e2eeef', divider='c1cccf', alloy='9da7ac', aluminum='c7ced0',
        trim='6d7779', graphite='424d53', slate='314453', ink='182126',
        glass='abcdd6', lamp='fff9ed', down='fff5dd', sky='e2eef6', shadow='737c7f',
        fern='23563d', leaf='437644', spring='789844', olive='637e46',
        navy='304865', turquoise='3d8f87', sienna='b66950', memo='fae695', peach='f7b9ad',
        soil='453933', paper='fafaf6', cup='e8ecee', textile='c5cbc8', jade='36786d')
    for name,h in palette.items():
        c=hex_rgb(h)
        rough=dict(alloy=.34,aluminum=.33,tile=.32,glass=.12,ceramic=.22,cup=.26,carpet=.94,mesh=.92,ceiling=.8)
        M[name]=make_mat(name,c,rough.get(name,.56),metallic=.53 if name in ['aluminum','alloy'] else 0,
            emission=c,emission_strength=dict(lamp=3.2,down=2.6,sky=.85).get(name,0),alpha=dict(glass=.085,film=.45).get(name,1))
    M['brass']=M['alloy']
    M['chair_leather']=M['mesh']
    M['desk_frame']=M['graphite']
    parent=add_empty('Atrium')

    def b(m,x,z,y,w,d,h,r=0,angle=0):
        return create_mesh_obj(m,bm_box(w,d,h,r,2 if r>.009 else 1),M[m],(x,-z,y),(0,0,angle),parent=parent,smooth=False)
    def cyl(m,x,z,y,r,h,top=None,n=16):
        return create_mesh_obj(m,bm_cyl(r,top if top is not None else r,h,n),M[m],(x,-z,y),parent=parent,smooth=False)
    def rod(m,start,end,r):
        a=Vector((start[0],-start[1],start[2]))
        b0=Vector((end[0],-end[1],end[2]))
        diff=b0-a
        return create_mesh_obj(m,bm_cyl(r,r,diff.length,8),M[m],(a+b0)*.5,Vector((0,0,1)).rotation_difference(diff).to_euler(),parent=parent,smooth=False)

    def plant(x,z,s=1,y=0,box=False):
        # Sculpt arched lanceolate leaves with a central vein, curled tips and
        # independent heights. A coarse, double-sided surface is enough per leaf.
        if not box:
            cyl('ceramic',x,z,y+s*.223,.171*s,s*.446,.219*s,24)
            cyl('stone',x,z,y+s*.441,.225*s,s*.031,n=24)
            cyl('soil',x,z,y+s*.457,.204*s,s*.005)
            cyl('alloy',x,z,y+s*.015,.17*s,s*.029)
            y+=s*.46
        for i in range(14 if s>.5 else 11):
            a=i*2.399+rand.uniform(-.29,.29)
            u=Vector((math.cos(a),math.sin(a),0))
            v=Vector((-u.y,u.x,0))
            h=rand.uniform(.56,1.13)*s
            reach=(.44 if i<8 else .25)*rand.uniform(.78,1.15)*s
            if i<8: h*=.67
            bm=bmesh.new()
            prev=None
            for t,w in [(0,.005),(.31,.025),(.58,.088),(.81,.067),(1,.001)]:
                p=u*(.04*s+reach*t**1.65)+Vector((0,0,h*(1.62*t-.69*t*t)-(.17*s if i<8 else .055*s)*t**6))
                curr=[bm.verts.new(p+v*(j*w*s)+Vector((0,0,abs(j)*w*s*.42))) for j in [-1,0,1]]
                if prev:
                    for k in range(2):
                        bm.faces.new((prev[k],curr[k],curr[k+1],prev[k+1]))
                prev=curr
            create_mesh_obj('foliage',bm,M[rand.choice(['leaf','spring','fern','olive'])],(x,-z,y),parent=parent)

    def cup(x,z,y,m='cup'):
        cyl(m,x,z,y+.054,.038,.108,.045,20)
        cyl('coffee',x,z,y+.108,.039,.002,n=20)
        create_mesh_obj('handle',bm_torus(.028,.006,12,5,rot=(math.pi/2,0,0)),M[m],(x+.046,-z,y+.055),parent=parent)
    def book(x,z,y,color,a=0):
        b(color,x,z,y+.013,.212,.282,.026,.005,a)
        b('paper',x+.003,z,y+.013,.212,.271,.016,.002,a)
        b(color,x,z,y+.024,.22,.283,.005,.001,a)
        b('paper',x-.012,z-.06,y+.027,.108,.033,.002,0,a)
    def binders(x,z,y,n,along=1):
        for i in range(n):
            h=rand.uniform(.283,.34)
            m=rand.choice(['navy','divider','graphite','ceramic','jade','stone'])
            if along==1:
                b(m,x+i*.071,z,y+h/2,.068,.248,h,.004)
                b('paper',x+i*.071,z+.125,y+h*.63,.044,.003,.142)
                b('ink',x+i*.071,z+.127,y+.059,.024,.004,.018)
            else:
                b(m,x,z+i*.073,y+h/2,.24,.069,h,.003)
                b('paper',x+.121*along/2,z+i*.073,y+h*.63,.003,.047,.152)
                b('ink',x+.122*along/2,z+i*.073,y+.063,.005,.023,.017)

    # Modular raised floor, woven carpet tiles and porcelain circulation strip.
    b('alloy',0,1.1,-.156,16.15,15.37,.287,.032)
    b('tile',0,1.1,-.016,16.01,15.21,.038)
    for s in [-1,1]:
        b('carpet',s*4.55,2.68,.009,6.86,7.74,.012)
        b('aluminum',s*1.116,2.68,.009,.013,7.75,.012)
        b('ash',4*s,-4.27,.01,7.98,4.45,.022)
        b('alloy',4*s,-2.025,.018,7.95,.045,.012)

    # Structural glazing. Openings flank the lobby brand wall.
    for s in [-1,1]:
        for i in range(5):
            x=s*(3.03+i*1.235)
            b('trim',x,-2,1.43,.035,.079,2.86)
            b('aluminum',x,-1.959,1.43,.02,.005,2.86)
        b('glass',s*5.49,-2,1.41,4.924,.012,2.8)
        for y,h in [(1.125,.13),(1.219,.016),(1.256,.008)]:
            b('film',s*5.49,-1.99,y,4.913,.004,h)
        for y in [.06,2.794]:
            b('trim',s*5.49,-2,y,4.97,.087,.068)
        b('plaster',4*s,-2,2.954,8,.188,.277)
        b('glass',s*2.28,-2,2.6,1.47,.015,.4)
        b('trim',s*2.28,-2,2.39,1.54,.072,.047)
        b('trim',s*1.56,-2,1.41,.047,.076,2.82)
        # Door leaf parked parallel to its return. Brushed handles and hinges.
        b('glass',s*1.58,-2.638,1.2,.016,1.258,2.35)
        for y in [.06,2.337]:
            b('alloy',s*1.58,-2.64,y,.042,1.256,.067)
        for k in [-1,1]:
            cyl('alloy',s*1.58+k*.053,-3.135,1.17,.014,.6,n=10)
        for y in [.934,1.404]:
            b('alloy',s*1.58,-3.135,y,.129,.022,.019)
        # Full-height glazing to the city. Operable shade rolls and base convectors.
        b('shell',4*s,-6.42,.15,8,.14,.3)
        b('shell',4*s,-6.42,2.954,8,.18,.25)
        b('glass',4*s,-6.47,1.53,8,.014,2.93)
        b('aluminum',4*s,-6.32,.31,8,.227,.04)
        for i in range(7):
            b('alloy',s*i*1.321,-6.385,1.59,.05,.132,2.82)
        for i in range(6):
            hh=[.28,.51,.51,.19,.32,.26][i]
            b('stone',s*(.66+i*1.32),-6.284,2.858-hh/2,1.3,.011,hh)
            b('alloy',s*(.66+i*1.32),-6.284,2.858-hh,1.3,.022,.021)
        plant(7.35*s,-5.73,1.02)
        plant(7.42*s,-1.3,1.08)
    b('plaster',0,-4.26,1.54,.154,4.5,3.08)
    b('plaster',0,-1.963,1.444,3.075,.22,2.888)
    b('stone',0,-1.843,1.64,3.026,.035,2.06)
    for x in [-1.46,1.46]:
        b('aluminum',x,-1.818,1.62,.01,.01,2.1)
    b('lamp',0,-1.823,2.697,2.86,.021,.025)
    b('alloy',0,-1.618,.089,2.921,.382,.166,.01)
    b('ceramic',0,-1.618,.277,2.99,.455,.398,.025)
    b('soil',0,-1.618,.477,2.892,.393,.006)
    for j in range(11):
        plant(-1.31+j*.262,-1.616,rand.uniform(.51,.62),.477,True)

    # Lift the ceiling and perimeter as a unit in the dollhouse view.
    atrium=parent
    parent=add_empty('Envelope')
    b('ceiling',0,1.1,3.108,16.2,15.45,.074)
    for s in [-1,1]:
        b('plaster',s*8,1.12,.206,.132,15.34,.412)
        b('plaster',s*8,1.12,2.917,.165,15.34,.32)
        b('glass',s*8.029,1.12,1.575,.014,15.33,2.37)
        b('shell',s*7.946,1.12,.412,.226,15.33,.042)
        b('trim',s*7.943,1.12,1.214,.11,15.33,.036)
        for j in range(12):
            z=-6.46+j*1.378
            b('alloy',s*7.943,z,1.6,.138,.049,2.477)
            if j%4==0:
                b('plaster',s*7.805,z,1.54,.372,.433,3.08,.01)
                b('aluminum',s*7.8,z,.067,.39,.44,.133)
            if j<11:
                h=rand.choice([.2,.4,.63,.88])
                b('stone',s*7.85,z+.689,2.77-h/2,.015,1.353,h)
                b('alloy',s*7.85,z+.689,2.77-h,.027,1.355,.019)
        b('plaster',s*4.084,8.74,1.53,8.19,.15,3.07)
        b('alloy',s*4.084,8.657,.048,8.19,.026,.096)
        for j in range(2):
            x=s*(1.99+j*1.02)
            b('trim',x,8.65,1.193,1.044,.045,2.39)
            b('ash',x,8.618,1.179,.984,.04,2.309)
            b('glass',x,8.58,1.591,.281,.017,.85)
            b('alloy',x-.397*s,8.563,1.003,.037,.062,.285)
            b('alloy',x-.351*s,8.514,1.037,.165,.04,.024)
        for j in range(6):
            x=s*(4.18+j*.592)
            b('shell',x,8.45,1.25,.584,.51,2.48,.008)
            b('alloy',x-.184*s,8.175,1.152,.016,.043,.197)
            b('ash',x,8.177,2.505,.587,.052,.046)
    # T-grid, opal white troffers, downlights, air-conditioning diffusers
    for j in range(27):
        b('aluminum',-7.8+.6*j,1.1,3.063,.011,15.36,.009)
    for j in range(26):
        b('aluminum',0,-6.3+.6*j,3.063,16.02,.012,.009)
    for x in [-6,-3,0,3,6]:
        for z in [-4.8,-2.4,0,2.4,4.8,7.2]:
            if abs(x)<.5 and z<-.01: continue
            b('trim',x,z,3.057,.588,1.18,.016)
            b('shell',x,z,3.046,.575,1.17,.016)
            b('lamp',x,z,3.036,.505,1.101,.012)
            for side in [-1,1]:
                b('down',x+side*.257,z,3.036,.007,1.098,.008)
    for x in [-4.8,4.8]:
        for z in [-3.6,1.2,6]:
            b('shell',x,z,3.034,.593,.59,.053)
            for k in range(4):
                w=.522-k*.093
                b('shadow',x,z,3.004-k*.013,w,w,.008)
                b('ceiling',x,z,2.997-k*.013,w-.033,w-.033,.012)
            cyl('shell',x-.92,z,3.031,.068,.056)
            cyl('trim',x-.92,z,2.998,.051,.013)
    for x in [-1.19,0,1.19]:
        cyl('alloy',x,-1.39,3.042,.101,.033)
        cyl('lamp',x,-1.39,3.024,.076,.01)
    parent=atrium
    # Boardroom
    b('carpet',-4.12,-4.27,.034,5.79,3.71,.02)
    b('ash',-4,-4.15,.763,4.35,1.3,.115,.055)
    b('ceramic',-4,-4.15,.826,4.32,1.27,.021,.01)
    b('alloy',-4,-4.15,.841,2.72,.115,.013,.005)
    for x in [-5.45,-2.55]:
        b('shell',x,-4.15,.4,.24,.94,.72)
        b('aluminum',x,-4.15,.068,.41,1,.056,.012)
    for s in [-1,1]:
        for x in [-5.5,-4.5,-3.5,-2.5]:
            c=add_empty('Board',(x,4.15-s*1.03,.05),(0,0,math.pi if s==1 else 0),parent)
            build_chair('board',M,c)
            book(x,-4.15+s*.373,.84,'graphite')
            cyl('film',x+.257,-4.15+s*.297,.896,.032,.112,.039)
    plant(-4,-4.15,.272,.852)
    b('shell',-7.312,-4.19,1.27,.113,2.607,2.43,.011)
    b('graphite',-7.22,-4.19,1.519,.102,2.311,1.343,.015)
    b('slate',-7.154,-4.19,1.519,.048,2.275,1.296)
    b('ink',-7.139,-4.19,.773,.056,1.425,.082,.021)
    for x in [-5.9,-2.1]:
        for z in [-4.22,-4.07]:
            cyl('trim',x,z,2.87,.006,.393,n=6)
    b('aluminum',-4,-4.15,2.678,4.026,.251,.073,.019)
    b('lamp',-4,-4.15,2.632,3.96,.216,.021)
    # Executive suite
    b('shell',3.6,-6.284,1.55,5.264,.16,3.1)
    for i in range(59):
        b('ash',1.03+i*.0887,-6.166,1.548,.066,.095,3.07)
    b('lamp',3.6,-6.094,3.004,5.08,.03,.033)
    b('carpet',3.58,-3.65,.04,4.23,2.84,.032)
    b('oak',3.58,-3.45,.8,3.25,1.1,.127,.04)
    b('stone',3.58,-3.45,.867,3.239,1.093,.023,.011)
    b('graphite',3.58,-3.45,.719,3.19,1.053,.043)
    b('oak',3.58,-3.03,.526,2.301,.065,.374)
    for x in [2.35,4.81]:
        b('shell',x,-3.45,.386,.66,.942,.653,.032)
        b('alloy',x,-3.45,.119,.604,.88,.111)
        for y in [.237,.445,.645]:
            b('aluminum',x,-3.925,y,.621,.023,.163,.007)
            b('shell',x,-3.94,y,.613,.015,.154,.006)
            b('graphite',x,-3.964,y+.027,.21,.018,.014)
    b('mesh',3.58,-3.51,.886,1.48,.67,.013,.005)
    # Closed laptop, fountain pen, notebook and desk lamp.
    b('aluminum',3.58,-3.51,.911,.412,.272,.036,.014)
    b('ceramic',3.58,-3.51,.929,.064,.061,.003)
    book(4.11,-3.57,.894,'walnut',-.08)
    b('graphite',4.272,-3.57,.906,.018,.166,.014,.005,-.14)
    cup(2.922,-3.6,.893)
    cyl('alloy',4.72,-3.33,.898,.116,.036,n=24)
    rod('graphite',(4.72,-3.33,.903),(4.81,-3.39,1.34),.012)
    rod('graphite',(4.81,-3.39,1.34),(4.51,-3.61,1.512),.011)
    cyl('alloy',4.51,-3.61,1.476,.119,.12,.07,24)
    cyl('down',4.51,-3.61,1.412,.108,.013)
    chief=add_empty('CEO',(3.58,4.36,.066),parent=parent)
    build_chair('chief',M,chief)
    chief.scale=(1.18,1.06,1.09)
    plant(2.32,-3.45,.373,.878)
    b('alloy',7.22,-4,.143,.85,2.926,.201,.071)
    b('textile',7.22,-4,.297,1,3.052,.305,.084)
    for j in range(3):
        b('textile',7.1,-5+j,.484,.84,.982,.214,.088)
        b('textile',7.54,-5+j,.728,.243,.982,.777,.091)
    for z in [-5.46,-2.54]:
        b('textile',7.22,z,.573,.979,.175,.517,.073)
        b('jade',7.19,z+(.267 if z<-4 else -.267),.758,.245,.409,.395,.091).rotation_euler.y=.21
    cyl('alloy',6.15,-4,.265,.213,.4,.18)
    cyl('ceramic',6.15,-4,.481,.467,.065,n=40)
    plant(6.25,-4.093,.267,.514)
    book(6.03,-3.922,.516,'navy',.32)
    # Perimeter mobile storage and reprographics alcove
    for s in [-1,1]:
        for z in [.26,3.33,6.43]:
            x=7.46*s
            b('aluminum',x,z,.089,.432,1.905,.146)
            b('shell',x,z,.494,.535,1.942,.696,.012)
            b('ash',x,z,.861,.566,1.958,.044,.008)
            for j in range(4):
                b('stone',x-s*.283,z-.726+j*.484,.5,.04,.476,.663,.006)
                b('trim',x-s*.319,z-.726+j*.484,.773,.047,.122,.013)
            if z==3.33:
                b('shell',x,z,1.019,.436,.627,.267,.016)
                b('ink',x-s*.154,z,1.129,.14,.542,.118)
                b('divider',x,z,1.219,.44,.571,.081,.009)
                b('paper',x-s*.183,z,1.091,.168,.318,.021)
                b('slate',x-s*.212,z+.194,1.19,.092,.168,.063)
            else:
                binders(x,z-.793,.885,6,-s*2)
                plant(x,z+.52,.533,.884)
    for x in [-6.69,6.69]:
        plant(x,7.49,1.13)
    # Small printer and supply station along the east bank, clear of the aisle.
    parent=add_empty('Supply')
    b('alloy',5.38,3.792,.09,1.882,.612,.135)
    b('shell',5.38,3.792,.493,1.982,.689,.712,.022)
    b('ash',5.38,3.792,.86,2.002,.709,.038,.006)
    for i in range(4):
        b('ceramic',4.643+.49*i,4.153,.502,.483,.04,.675,.006)
        b('graphite',4.643+.49*i,4.181,.731,.153,.024,.017,.005)
    binders(4.58,3.81,.879,6)
    b('divider',5.484,3.75,1.081,.537,.488,.394,.043)
    b('ink',5.484,3.977,1.146,.453,.042,.151,.01)
    b('shell',5.484,3.75,1.29,.546,.516,.075,.011)
    b('paper',5.484,3.988,1.09,.325,.205,.012)
    plant(6.016,3.734,.721,.88)
    parent=atrium
    # Workstations. Reuse the articulated Phase 1 employees with a new chair frame.
    specs=dict([('muse',muse_spec)]+specialists)
    for i,emp in enumerate(['muse','codex','antigravity','trae','gemini','workbuddy','google_media']):
        spec=specs[emp]
        parent=add_empty('Station_'+emp, ([-5.1,-1.95,1.95,5.1][i%4],-.35-3.48*(i//4),0))
        spec['char_offset']=(0,0,0)
        seat=add_empty('Worker_'+emp,(0,-.51,.016),(0,0,math.pi),parent)
        build_chair(emp,M,seat)
        build_employee_avatar(emp,spec,M,seat)
        # Matte white height-adjustable desk, shadow gap, steel feet, cable tray
        b('shell',0,-.13,.74,2.17,.939,.048,.015)
        b('aluminum',0,-.13,.706,2.131,.916,.019,.007)
        b('divider',0,-.45,.628,1.594,.224,.108,.01)
        b('alloy',0,-.45,.677,1.623,.247,.025,.007)
        b('divider',0,-.607,.864,2.127,.049,.529,.024)
        for x in [-.946,.946]:
            b('shell',x,-.13,.327,.081,.113,.535,.01)
            b('aluminum',x,-.13,.603,.073,.098,.134,.006)
            b('shell',x,-.13,.681,.103,.67,.041,.008)
            b('shell',x,-.13,.069,.108,.807,.057,.018)
            for z in [-.47,.2]:
                b('trim',x,z,.036,.076,.069,.036,.006)
        side=1 if i%2==0 else -1
        x=.649*side
        b('alloy',x,-.049,.077,.37,.54,.105)
        b('shell',x,-.05,.373,.43,.609,.579,.021)
        for j in range(3):
            b('stone',x,.26,.187+j*.187,.413,.026,.178,.006)
            b('trim',x,.278,.243+j*.187,.158,.009,.016,.003)
        # Slim monitor with a milled aluminium foot
        b('mesh',0,-.058,.769,1.076,.611,.008,.003)
        b('aluminum',0,-.406,.986,.072,.046,.395,.009)
        b('alloy',0,-.352,.784,.289,.201,.024,.009)
        b('graphite',0,-.349,1.19,1.012,.067,.594,.022)
        b('ink',0,-.311,1.19,.989,.011,.565,.005)
        b('lamp',.454,-.304,.904,.016,.005,.004)
        b('alloy',0,-.396,1.19,.176,.052,.175,.019)
        b('ink',0,-.339,1.494,.102,.037,.024,.008)
        cyl('alloy',.372,-.495,.766,.039,.005)
        rod('ink',(.372,-.495,.77),(.32,-.488,.84),.005)
        rod('ink',(.32,-.488,.84),(0,-.432,.862),.005)
        # Keyboard including spacebar, function strip and navigation keys
        b('aluminum',0,.104,.784,.463,.16,.022,.008)
        for row in range(5):
            for col in range(15):
                if row==4 and 3<=col<=8:continue
                b('graphite',col*.029-.203,.044+row*.03,.801,.026,.026,.011)
        b('graphite',-.0435,.164,.801,.171,.026,.011)
        create_mesh_obj('Mouse',bm_sphere(.037,.06,.024,12,6,center=(.346,-.103,.787)),M['shell'],parent=parent)
        b('trim',.346,.084,.808,.006,.021,.005,.002)
        # Personal items vary across desks, no task data is baked into the model
        detail=['navy','jade','sienna','navy','graphite','turquoise','sienna'][i]
        book(-.723,.105,.767,detail,.07*(i%3-1))
        b('graphite',-.56,.123,.775,.012,.164,.013,.005,-.136)
        cup(.618,.114,.764,'cup' if i%2 else 'navy')
        if i in [0,2,5]:
            binders(.634,-.411,.766,5)
            plant(.875,.004,.34,.766)
        else:
            plant(.835,-.271,.421,.766)
            b('graphite',.786,.154,.775,.092,.164,.016,.005,-.15)
            b('slate',.786,.154,.784,.084,.149,.003,0,-.15)
        # Slight shadow reveal at the edge of the keyboard mat.
        b('aluminum',-.77,-.33,.859,.512,.061,.169,.012)
        b('alloy',-.77,-.327,.778,.536,.109,.022,.005)
        for j in range(1+i%3):
            b('peach' if j==1 else 'memo',-.37+j*.085,-.571,1.029,.074,.004,.079)
        b('memo',-.353,.176,.784,.084,.079,.018,.002,.04)
    # Join by material within each rigid joint to limit draw calls.
    groups={}
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH':
            groups.setdefault((obj.parent,obj.active_material),[]).append(obj)
    for objs in groups.values():
        if len(objs)>1:
            with bpy.context.temp_override(active_object=objs[0],selected_editable_objects=objs):
                bpy.ops.object.join()
    if not os.getenv('HQ_FAST'):
        bake_contact()
    path=os.path.join(os.path.dirname(__file__),'../ai-hq-assets/hq-office.glb')
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path),export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_yup=True,export_apply=True)
build_all()
