"""
Unreal Engine 5 Editor Python Utility
Run via: Tools -> Execute Python Script inside UE5.4+ Editor.
Configures Subsurface Profile (horror pale skin) and LOD screen sizes on imported character meshes.
"""
import unreal

def create_horror_subsurface_profile(package_path="/Game/Characters/Materials"):
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    factory = unreal.SubsurfaceProfileFactory()
    profile = asset_tools.create_asset("SP_HorrorPaleSkin", package_path, unreal.SubsurfaceProfile, factory)
    if profile:
        settings = profile.get_editor_property("settings")
        settings.scatter_radius = 1.2
        settings.subsurface_color = unreal.LinearColor(0.55, 0.39, 0.37, 1.0)
        profile.set_editor_property("settings", settings)
        unreal.EditorAssetLibrary.save_loaded_asset(profile)
        unreal.log("Created SP_HorrorPaleSkin Subsurface Profile.")

def configure_character_lods(skeletal_mesh_path="/Game/MetaHumans/EvilNun/SK_EvilNun"):
    skel_mesh = unreal.EditorAssetLibrary.load_asset(skeletal_mesh_path)
    if not skel_mesh:
        unreal.log_warning(f"SkeletalMesh not found at {skeletal_mesh_path}")
        return

    screen_sizes = [1.0, 0.45, 0.25, 0.10]
    for lod_idx, screen_size in enumerate(screen_sizes):
        lod_info = skel_mesh.get_editor_property("lod_info")
        if lod_idx < len(lod_info):
            lod_info[lod_idx].screen_size = unreal.PerPlatformFloat(default=screen_size)
    unreal.EditorAssetLibrary.save_loaded_asset(skel_mesh)
    unreal.log(f"Configured LODs for {skeletal_mesh_path}")

if __name__ == "__main__":
    create_horror_subsurface_profile()
    configure_character_lods()
