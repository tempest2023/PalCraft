import argparse
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def look_at(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
parser = argparse.ArgumentParser()
parser.add_argument("--input", required=True)
parser.add_argument("--output", required=True)
parser.add_argument("--model-output", required=True)
parser.add_argument("--psk-addon")
args = parser.parse_args(arguments)


def install_addon(path):
    bpy.ops.preferences.addon_install(filepath=path, overwrite=True)
    module = Path(path).stem
    try:
        bpy.ops.preferences.addon_enable(module=module)
    except Exception:
        # Current io_scene_psk_psa packages register through Blender's extension
        # loader and may already be enabled immediately after installation.
        pass


def import_psk(path):
    failures = []
    for operator in (
        lambda: bpy.ops.import_scene.psk(filepath=path),
        lambda: bpy.ops.psk.import_file(filepath=path),
    ):
        try:
            result = operator()
            if "FINISHED" in result:
                return
        except Exception as error:
            failures.append(str(error))
    raise RuntimeError("No compatible PSK importer is enabled: " + " | ".join(failures))


def import_model(path):
    extension = Path(path).suffix.lower()
    if extension in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif extension == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    elif extension in (".psk", ".pskx"):
        if args.psk_addon:
            install_addon(args.psk_addon)
        import_psk(path)
    else:
        raise RuntimeError(f"Unsupported model format: {extension}")


def mesh_bounds(meshes):
    corners = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
    minimum = Vector((min(point.x for point in corners), min(point.y for point in corners), min(point.z for point in corners)))
    maximum = Vector((max(point.x for point in corners), max(point.y for point in corners), max(point.z for point in corners)))
    return minimum, maximum


def normalize_model(meshes):
    minimum, maximum = mesh_bounds(meshes)
    height = max(maximum.z - minimum.z, 0.0001)
    scale = 2.0 / height
    roots = [obj for obj in bpy.context.scene.objects if obj.parent is None and obj.type not in {"CAMERA", "LIGHT"}]
    for root in roots:
        root.scale = tuple(component * scale for component in root.scale)
    bpy.context.view_layer.update()
    minimum, maximum = mesh_bounds(meshes)
    offset = Vector((-(minimum.x + maximum.x) * 0.5, -(minimum.y + maximum.y) * 0.5, -minimum.z))
    for root in roots:
        root.location += offset
    bpy.context.view_layer.update()


def texture_kind(path):
    stem = Path(path).stem.lower()
    if any(token in stem for token in ("normal", "_n", "_nor")):
        return "normal"
    if any(token in stem for token in ("mask", "orm", "rough", "metal")):
        return "packed"
    return "base"


def attach_available_textures(meshes, source_directory):
    texture_paths = [
        path for path in Path(source_directory).rglob("*")
        if path.suffix.lower() in {".png", ".tga", ".jpg", ".jpeg"} and texture_kind(path) == "base"
    ]
    for material in {slot.material for mesh in meshes for slot in mesh.material_slots if slot.material}:
        material.use_nodes = True
        nodes = material.node_tree.nodes
        principled = next((node for node in nodes if node.type == "BSDF_PRINCIPLED"), None)
        if not principled:
            continue
        material_key = "".join(character for character in material.name.lower() if character.isalnum())
        candidates = sorted(
            texture_paths,
            key=lambda path: (
                material_key not in "".join(character for character in path.stem.lower() if character.isalnum()),
                len(path.name),
            ),
        )
        if not candidates:
            continue
        image = bpy.data.images.load(str(candidates[0]), check_existing=True)
        texture = nodes.new("ShaderNodeTexImage")
        texture.image = image
        material.node_tree.links.new(texture.outputs["Color"], principled.inputs["Base Color"])
        material.node_tree.links.new(texture.outputs["Alpha"], principled.inputs["Alpha"])
        if hasattr(material, "surface_render_method"):
            material.surface_render_method = "DITHERED"
        elif hasattr(material, "blend_method"):
            material.blend_method = "BLEND"


bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
import_model(args.input)
meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
if not meshes:
    raise RuntimeError("Imported model has no mesh objects")
normalize_model(meshes)
attach_available_textures(meshes, os.path.dirname(args.input))
bpy.ops.export_scene.gltf(
    filepath=args.model_output,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
)

minimum, maximum = mesh_bounds(meshes)
center = (minimum + maximum) * 0.5
extent = maximum - minimum

camera_data = bpy.data.cameras.new("PalCraftPortraitCamera")
camera = bpy.data.objects.new("PalCraftPortraitCamera", camera_data)
bpy.context.scene.collection.objects.link(camera)
bpy.context.scene.camera = camera
camera_data.type = "ORTHO"
camera_data.ortho_scale = max(extent.x, extent.z) * 1.28
camera.location = (center.x, center.y - max(extent.length, 1.0) * 2.4, center.z + extent.z * 0.03)
look_at(camera, center)

world = bpy.context.scene.world or bpy.data.worlds.new("PalCraftPortraitWorld")
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.055, 0.075, 0.09, 1.0)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.32

for name, energy, location, size in [
    ("Key", 1100, (center.x - extent.x, center.y - extent.y * 1.8, center.z + extent.z * 1.4), 4.0),
    ("Fill", 650, (center.x + extent.x, center.y - extent.y, center.z + extent.z * 0.4), 3.0),
    ("Rim", 900, (center.x, center.y + extent.y * 1.8, center.z + extent.z), 2.5),
]:
    light_data = bpy.data.lights.new(name, "AREA")
    light_data.energy = energy
    light_data.shape = "DISK"
    light_data.size = size
    light = bpy.data.objects.new(name, light_data)
    bpy.context.scene.collection.objects.link(light)
    light.location = location
    look_at(light, center)

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT"
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True
scene.render.filepath = args.output
scene.view_settings.look = "AgX - Medium High Contrast"
bpy.ops.render.render(write_still=True)
