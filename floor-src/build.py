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
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=min(segs,16), v_segments=min(rings,10), radius=1.0)
    # Remove lower front face vertices so face stays completely open and clean
    to_del = []
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Front is -Y. Keep hair covering top (nz > 0.24), back (ny > 0.18), and upper sides
        front_cut = 0.26 + bang_tilt * nx  # gentle diagonal side-part hairline
        if ny < 0.12 and nz < front_cut:
            to_del.append(v)
        elif ny >= 0.12 and nz < -0.58:
            to_del.append(v)
    if to_del:
        bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Stretch back and side curtains smoothly for longer styles (bob/waves)
        x = nx * rx
        y = ny * ry
        z = nz * rz
        if nz < 0.0 and ny > 0.05:
            z -= back_drop * (-nz)
            y += back_drop * 0.18 * (-nz)
        if nz < 0.05 and abs(nx) > 0.55 and ny > -0.25:
            z -= side_drop * max(0.0, 0.05 - nz)
            x *= 1.0 + 0.05 * side_drop
        # Gentle crown volume on top
        if nz > 0.45:
            z += 0.018 * (nz - 0.45)
        v.co = Vector((x + center[0], y + center[1], z + center[2]))
    # Give hair cap clean volumetric thickness so edges never look paper-thin
    if bm.faces:
        res = bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.018)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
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
            bm = bm_sphere(0.054, 0.115, 0.040, segs=12, rings=8, center=(lx, -0.41, 0.040))
            create_mesh_obj(f"Emp_{emp_id}_Shoe{side}", bm, shoes, parent=root)

    # --- Torso Pivot (breathing / leaning) ---
    torso = add_empty(f"Emp_{emp_id}_Torso", loc=(0, 0.01, hip_z + 0.03), parent=root)

    # Tailored sculpted jacket torso (broad shoulders tapering neatly to waist, flattened chest depth)
    bm = bm_limb((0, 0, 0.02), (0, 0, 0.43), 0.145, 0.185, segs=20)
    for v in bm.verts:
        v.co.y *= 0.65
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
    elif acc == "headphones":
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

    return root


def build_chair(emp_id, M, parent):
    chair = add_empty(f"Chair_{emp_id}", loc=(0, 0.06, 0), parent=parent)
    bm = bm_cyl(0.036, 0.030, 0.38, segs=12, center=(0, 0, 0.23))
    create_mesh_obj(f"Chair_{emp_id}_Stem", bm, M["chrome"], parent=chair)
    for i in range(5):
        a = i * 2.0 * math.pi / 5.0
        bm = bm_box(0.038, 0.27, 0.03, bevel=0.008, segs=1)
        bmesh.ops.transform(bm, matrix=Euler((0, 0, a)).to_matrix().to_4x4(), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(math.sin(a) * 0.135, math.cos(a) * 0.135, 0.055), verts=bm.verts)
        create_mesh_obj(f"Chair_{emp_id}_Leg_{i}", bm, M["desk_frame"], parent=chair)
        bm = bm_sphere(0.024, 0.024, 0.024, segs=6, rings=4, center=(math.sin(a) * 0.26, math.cos(a) * 0.26, 0.024))
        create_mesh_obj(f"Chair_{emp_id}_Wheel_{i}", bm, M["desk_frame"], parent=chair)
    bm = bm_box(0.48, 0.46, 0.08, bevel=0.028, segs=2, center=(0, -0.02, 0.43))
    create_mesh_obj(f"Chair_{emp_id}_Seat", bm, M["chair_leather"], parent=chair)
    bm = bm_box(0.44, 0.07, 0.54, bevel=0.028, segs=2, center=(0, 0.20, 0.74))
    create_mesh_obj(f"Chair_{emp_id}_Back", bm, M["chair_leather"], parent=chair)
    bm = bm_box(0.055, 0.035, 0.42, bevel=0.01, segs=1, center=(0, 0.235, 0.69))
    create_mesh_obj(f"Chair_{emp_id}_Spine", bm, M["brass"], parent=chair)
    for s in (-1, 1):
        bm = bm_box(0.048, 0.28, 0.03, bevel=0.01, segs=1, center=(s * 0.265, -0.01, 0.61))
        create_mesh_obj(f"Chair_{emp_id}_Arm_{s}", bm, M["chair_leather"], parent=chair)
        bm = bm_cyl(0.016, 0.016, 0.19, segs=8, center=(s * 0.265, 0.03, 0.51))
        create_mesh_obj(f"Chair_{emp_id}_ArmPost_{s}", bm, M["chrome"], parent=chair)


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
    # Layout coordinates use web X,Z and height. Blender Y is -Z.
    for name,h in dict(oak='ba8051',teak='815038',ink='202f38',felt='426267',linen='e6dac4',tile='b9b8ac',jade='277966',lime='7da15a',gold='cb985a',slate='283d4c',sky='9cc4dc',lamp='fff0cb',glass='92c7ca',blue='587e97').items():
        c=hex_rgb('#'+h)
        M[name]=make_mat(name,c,.55,emission=c,emission_strength=2 if name=='lamp' else .48 if name=='sky' else 0,alpha=.13 if name=='glass' else 1)
    parent=add_empty('Atrium')
    def b(m,x,z,y,w,d,h,r=0):
        return create_mesh_obj(m,bm_box(w,d,h,r),M[m],(x,-z,y),parent=parent,smooth=False)
    def pot(x,z,s=1,y=0):
        create_mesh_obj('Stone',bm_cyl(.23*s,.3*s,.46*s,14),M['linen'],(x,-z,y+.23*s),parent=parent)
        for i in range(12):
            a=i*2.4
            l=s*(.82+.19*(i%4))
            obj=create_mesh_obj('Leaf',bm_sphere(.115*s,.044*s,l*.36,7,4,center=(0,0,l*.33)),M['jade' if i%3 else 'lime'],(x,-z,y+.42*s),parent=parent)
            obj.rotation_euler=(1-i%4*.28,0,a)
    b('ink',0,0,-.2,16.3,13.3,.35,.09)
    for i in range(16):
        b('tile',i-7.5,0,-.026,.995,13,.05)
    for s in [-1,1]:
        b('felt',4*s,2.0,.008,5.85,6.7,.018)
        b('gold',s*.92,2,.005,.028,8,.012)
        b('teak',4*s,-4.27,.01,8,4.45,.025)
        for i in range(22):
            b('oak',4*s,-6.41+i*.2,.026,7.98,.196,.014)
        # Glass partitions with open doors to the central corridor
        b('glass',s*4.95,-2,1.36,6.1,.035,2.72)
        for i in range(5):
            b('ink',s*(1.9+1.51*i),-2,1.37,.045,.055,2.74)
        for y in [.08,2.72,1.05]:
            b('gold' if y==1.05 else 'ink',s*4.95,-2,y,6.12,.06,.035)
        b('ink',s*4,-4,2.94,3.6,.28,.08)
        b('lamp',s*4,-3.995,2.89,3.55,.26,.035)
        for z in [-5.86,-1.15,2,5.68]:
            pot(7.37*s,z)
        for z in [.25,3.5]:
            b('ink',s*7.91,z,1.48,.16,.32,3)
            b('lamp',s*7.82,z,1.56,.02,.05,2.6)
    b('slate',0,-4.25,1.55,.16,4.5,3.1)
    b('sky',0,-6.6,1.62,16,.08,3.24)
    for i in range(42):
        h=.35+(i*17%13)*.145
        b('blue',i*.38-7.8,-6.51,h*.5,.37,.05,h)
        for j in range(int(h*4)):
            b('sky',i*.38-7.8,-6.47,.16+j*.24,.23,.025,.045)
    for i in range(13):
        b('ink',i*1.32-7.92,-6.39,1.6,.06,.1,3.2)
    b('ink',0,-6.39,3.2,16,.15,.1)
    # Cutaway shell is hidden when looking down from above.
    atrium=parent
    parent=add_empty('Envelope')
    b('linen',0,0,3.32,16,13,.12)
    for side in [-1,1]:
        b('sky',8.04*side,0,1.62,.08,13,3.24)
        for j in range(10):
            b('ink',7.97*side,-6.45+j*1.42,1.62,.08,.06,3.24)
        for j in range(7):
            b('oak',side*(.94+.15*j),0,3.19,.075,13,.11)
        for z in [-.18,3.1,5.7]:
            b('slate',4.3*side,z,3.2,4.1,.31,.1)
            b('lamp',4.3*side,z,3.14,4,.26,.035)
    b('slate',0,6.56,1.6,16,.1,3.2)
    parent=atrium
    # Board room
    b('felt',-4,-4.18,.046,5.5,3.48,.03)
    b('linen',-4,-4.15,.763,4.35,1.3,.115,.055)
    for x in [-5.45,-2.55]:
        b('ink',x,-4.15,.4,.24,.94,.72)
    for s in [-1,1]:
        for x in [-5.5,-4.5,-3.5,-2.5]:
            c=add_empty('Board',(x,4.15-s*1.03,.05),(0,0,math.pi if s==1 else 0),parent)
            build_chair('board',M,c)
            b('teak',x,-4.15+s*.37,.83,.32,.25,.02)
    pot(-4,-4.15,.29,.84)
    # Executive suite and video wall
    b('ink',3.6,-6.26,1.6,5.24,.16,3.16)
    for i in range(34):
        b('teak',1.1+i*.152,-6.15,1.6,.108,.09,3.14)
    b('lamp',3.6,-6.08,2.99,5,.03,.032)
    b('felt',3.58,-3.65,.05,4.24,2.84,.04)
    b('teak',3.58,-3.45,.8,3.25,1.1,.14,.045)
    b('gold',3.58,-3.45,.72,3.22,1.08,.023)
    for x in [2.35,4.81]:
        b('ink',x,-3.45,.39,.66,.94,.66,.035)
    b('felt',3.58,-3.5,.88,1.5,.68,.025)
    build_chair('chief',M,add_empty('CEO',(3.58,4.36,.07),parent=parent))
    pot(2.32,-3.45,.36,.87)
    b('teak',7.22,-4,.23,1,2.96,.35,.08)
    for j in range(3):
        b('linen',7.1,-5+j,.48,.84,.98,.25,.1)
        b('linen',7.54,-5+j,.74,.24,.98,.78,.1)
    b('gold',6.1,-4,.22,.46,.9,.37)
    b('linen',6.1,-4,.43,.76,1.52,.08,.04)
    for i,(emp,spec) in enumerate([('muse',muse_spec)]+specialists):
        parent=add_empty('Station_'+emp, ([-5.1,-1.95,1.95,5.1][i%4],-.45-3.28*(i//4),0))
        spec['char_offset']=(0,0,0)
        seat=add_empty('Worker_'+emp,(0,-.51,.02),(0,0,math.pi),parent)
        build_chair(emp,M,seat)
        build_employee_avatar(emp,spec,M,seat)
        b('oak',0,-.13,.729,2.17,.95,.071,.026)
        b('ink',0,-.13,.683,2.13,.92,.028)
        for x in [-.94,.94]:
            b('ink',x,-.13,.36,.076,.72,.69,.016)
        b('felt',0,-.08,.77,1.34,.73,.012)
        b('ink',0,-.39,.96,.07,.05,.37)
        b('ink',0,-.33,.79,.35,.19,.025,.01)
        b('ink',0,-.34,1.19,1.01,.067,.594,.023)
        b('gold',0,-.3,.915,.12,.012,.01)
        b('ink',0,.104,.79,.48,.155,.024,.009)
        for j in range(4):
            for i in range(13):
                b('tile',i*.035-.21,.054+j*.033,.806,.03,.027,.009)
        b('linen',.39,.12,.79,.074,.115,.038,.016)
        b('slate',-.76,.06,.788,.28,.36,.04,.01)
        b('gold',-.76,.06,.812,.024,.36,.009)
        pot(.78,-.32,.36,.77)
        b('ink',-.77,-.33,.859,.51,.06,.169,.014)
    # Join by material within each rigid joint to limit draw calls.
    groups={}
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH':
            groups.setdefault((obj.parent,obj.active_material),[]).append(obj)
    for objs in groups.values():
        if len(objs)>1:
            with bpy.context.temp_override(active_object=objs[0],selected_editable_objects=objs):
                bpy.ops.object.join()
    path=os.path.join(os.path.dirname(__file__),'../ai-hq-assets/hq-office.glb')
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path),export_format='GLB',export_yup=True,export_apply=True)
build_all()
