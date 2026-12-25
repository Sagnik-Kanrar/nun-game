"""
High-Resolution Procedural PBR Texture Forge.
Generates seamless 512x512 Albedo, Tangent-Space Normal, Roughness, and Ambient Occlusion maps.
"""

import os
import numpy as np
from PIL import Image

TEX_SIZE = 512


def _tileable_noise(size: int, grid: int, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    base = rng.random((grid, grid), dtype=np.float32)
    # Bilinear periodic upsampling via FFT or numpy interpolation
    y = np.linspace(0, grid, size, endpoint=False)
    x = np.linspace(0, grid, size, endpoint=False)
    yi = np.floor(y).astype(int) % grid
    xi = np.floor(x).astype(int) % grid
    yi1 = (yi + 1) % grid
    xi1 = (xi + 1) % grid
    fy = (y - np.floor(y))[:, None]
    fx = (x - np.floor(x))[None, :]
    # Smoothstep
    fy = fy * fy * (3.0 - 2.0 * fy)
    fx = fx * fx * (3.0 - 2.0 * fx)

    v00 = base[np.ix_(yi, xi)]
    v10 = base[np.ix_(yi, xi1)]
    v01 = base[np.ix_(yi1, xi)]
    v11 = base[np.ix_(yi1, xi1)]
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy


def fbm(size: int = TEX_SIZE, octaves: int = 5, base_grid: int = 8, seed: int = 42) -> np.ndarray:
    acc = np.zeros((size, size), dtype=np.float32)
    amp = 0.5
    norm = 0.0
    for i in range(octaves):
        g = min(size, base_grid * (2 ** i))
        acc += amp * _tileable_noise(size, g, seed + i * 17)
        norm += amp
        amp *= 0.5
    return np.clip(acc / norm, 0.0, 1.0)


def height_to_normal(height: np.ndarray, strength: float = 3.5) -> np.ndarray:
    """Sobel-based periodic tangent-space normal map in [0, 255] uint8."""
    h = height.astype(np.float32)
    dx = (
        np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    ) * strength
    dy = (
        np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    ) * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(h)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / ln, ny / ln, nz / ln
    rgb = np.stack([(nx * 0.5 + 0.5), (ny * 0.5 + 0.5), (nz * 0.5 + 0.5)], axis=-1)
    return np.clip(rgb * 255.0, 0, 255).astype(np.uint8)


def height_to_ao(height: np.ndarray, strength: float = 0.7) -> np.ndarray:
    """Approximates cavity ambient occlusion from local height relative to blurred neighborhood."""
    from PIL import ImageFilter
    h_img = Image.fromarray(np.clip(height * 255.0, 0, 255).astype(np.uint8), mode="L")
    blur = np.asarray(h_img.filter(ImageFilter.GaussianBlur(radius=6)), dtype=np.float32) / 255.0
    diff = np.clip(height - blur, -0.5, 0.5)
    ao = np.clip(0.85 + diff * strength * 1.4, 0.25, 1.0)
    return np.clip(ao * 255.0, 0, 255).astype(np.uint8)


def save_pbr_set(
    out_dir: str,
    name: str,
    albedo: np.ndarray,
    height: np.ndarray,
    roughness: np.ndarray,
    normal_strength: float = 3.5,
    ao_strength: float = 0.8,
) -> dict:
    tex_dir = os.path.join(out_dir, name)
    os.makedirs(tex_dir, exist_ok=True)
    alb_u8 = np.clip(albedo * 255.0, 0, 255).astype(np.uint8)
    nrm_u8 = height_to_normal(height, strength=normal_strength)
    rgh_u8 = np.clip(roughness * 255.0, 0, 255).astype(np.uint8)
    ao_u8 = height_to_ao(height, strength=ao_strength)

    Image.fromarray(alb_u8, mode="RGB").save(os.path.join(tex_dir, "albedo.png"), optimize=True)
    Image.fromarray(nrm_u8, mode="RGB").save(os.path.join(tex_dir, "normal.png"), optimize=True)
    Image.fromarray(rgh_u8, mode="L").save(os.path.join(tex_dir, "roughness.png"), optimize=True)
    Image.fromarray(ao_u8, mode="L").save(os.path.join(tex_dir, "ao.png"), optimize=True)

    return {
        "name": name,
        "resolution": [TEX_SIZE, TEX_SIZE],
        "maps": {
            "albedo": f"/assets/textures/{name}/albedo.png",
            "normal": f"/assets/textures/{name}/normal.png",
            "roughness": f"/assets/textures/{name}/roughness.png",
            "ao": f"/assets/textures/{name}/ao.png",
        },
    }


def _coords() -> tuple[np.ndarray, np.ndarray]:
    v = np.linspace(0.0, 1.0, TEX_SIZE, endpoint=False, dtype=np.float32)
    yy, xx = np.meshgrid(v, v, indexing="ij")
    return xx, yy


def generate_all_textures(out_dir: str) -> list[dict]:
    xx, yy = _coords()
    manifest = []

    # 1. Mansion aged oak parquet
    n1 = fbm(seed=101, base_grid=8)
    n_fine = fbm(seed=102, base_grid=32)
    plank_rows = 8
    plank_cols = 4
    row_idx = np.floor(yy * plank_rows)
    x_shifted = (xx + (row_idx % 2) * (0.5 / plank_cols)) % 1.0
    col_idx = np.floor(x_shifted * plank_cols)
    plank_id = (row_idx * 13 + col_idx * 7) % 11 / 11.0
    seam_y = np.abs((yy * plank_rows) % 1.0 - 0.5) > 0.485
    seam_x = np.abs((x_shifted * plank_cols) % 1.0 - 0.5) > 0.49
    seam = np.logical_or(seam_x, seam_y).astype(np.float32)
    grain = np.sin((yy * 40.0 + n1 * 6.0 + plank_id * 5.0) * np.pi) * 0.5 + 0.5
    wood_val = 0.25 + 0.35 * grain + 0.2 * n_fine - 0.12 * plank_id
    albedo = np.stack([wood_val * 0.52, wood_val * 0.31, wood_val * 0.18], axis=-1)
    albedo *= (1.0 - seam[..., None] * 0.75)
    height = 0.75 + 0.15 * grain + 0.1 * n_fine - seam * 0.65
    rough = np.clip(0.42 + 0.28 * n1 + seam * 0.4, 0.2, 0.95)
    manifest.append(save_pbr_set(out_dir, "mansion_wood_parquet", albedo, height, rough, 4.0))

    # 2. Mansion damaged damask wallpaper
    n_wall = fbm(seed=201, base_grid=6)
    n_peel = fbm(seed=202, base_grid=12)
    damask = (
        np.cos(xx * 8 * np.pi) * np.cos(yy * 8 * np.pi)
        + 0.5 * np.cos(xx * 16 * np.pi) * np.cos(yy * 16 * np.pi)
    )
    damask = np.clip(damask * 0.35 + 0.5, 0.0, 1.0)
    peel_mask = np.clip((n_peel - 0.62) * 8.0, 0.0, 1.0)
    paper_col = np.stack(
        [0.24 + 0.14 * damask, 0.06 + 0.04 * damask, 0.07 + 0.03 * damask], axis=-1
    )
    plaster_col = np.stack(
        [0.42 + 0.15 * n_wall, 0.39 + 0.14 * n_wall, 0.34 + 0.12 * n_wall], axis=-1
    )
    albedo = paper_col * (1.0 - peel_mask[..., None]) + plaster_col * peel_mask[..., None]
    # Water stain darkening
    stain = np.clip(1.0 - 0.45 * np.maximum(0.0, n_wall - 0.55) * 2.5, 0.5, 1.0)
    albedo *= stain[..., None]
    height = 0.72 + 0.08 * damask * (1.0 - peel_mask) - peel_mask * 0.38 + n_wall * 0.1
    rough = np.clip(0.72 + 0.2 * peel_mask + 0.1 * n_wall, 0.4, 0.98)
    manifest.append(save_pbr_set(out_dir, "mansion_wallpaper_damask", albedo, height, rough, 4.5))

    # 3. Mansion dark walnut wainscoting
    n_wain = fbm(seed=301, base_grid=10)
    panel_x = (xx * 4.0) % 1.0
    panel_y = yy
    molding = (
        (np.abs(panel_x - 0.5) > 0.38)
        | (panel_y < 0.12)
        | (panel_y > 0.88)
    ).astype(np.float32)
    grain_w = np.sin((yy * 28.0 + n_wain * 4.0) * np.pi) * 0.5 + 0.5
    base_w = 0.16 + 0.12 * grain_w + 0.06 * molding
    albedo = np.stack([base_w * 0.85, base_w * 0.52, base_w * 0.30], axis=-1)
    height = 0.45 + 0.35 * molding + 0.1 * grain_w
    rough = np.clip(0.36 + 0.2 * n_wain, 0.2, 0.8)
    manifest.append(save_pbr_set(out_dir, "mansion_wainscoting", albedo, height, rough, 4.5))

    # 4. Mansion cracked plaster ceiling
    n_pl = fbm(seed=401, base_grid=8)
    n_cr = fbm(seed=402, base_grid=24)
    crack = np.clip(1.0 - np.abs(n_cr - 0.5) * 32.0, 0.0, 1.0)
    base_p = 0.56 - 0.18 * n_pl - 0.25 * crack
    albedo = np.stack([base_p * 0.96, base_p * 0.93, base_p * 0.85], axis=-1)
    height = 0.8 - 0.55 * crack - 0.15 * n_pl
    rough = np.clip(0.82 + 0.15 * n_pl, 0.6, 0.98)
    manifest.append(save_pbr_set(out_dir, "mansion_plaster_ceiling", albedo, height, rough, 4.0))

    # 5. Mansion Nero Marquina marble
    n_mb = fbm(seed=501, base_grid=6)
    vein = np.exp(-np.abs(np.sin((xx * 3.0 + yy * 2.0 + n_mb * 2.8) * np.pi)) * 18.0)
    base_m = 0.07 + 0.04 * n_mb
    albedo = np.stack(
        [base_m + vein * 0.65, base_m + vein * 0.62, base_m + vein * 0.56], axis=-1
    )
    height = 0.8 + 0.04 * n_mb - 0.08 * vein
    rough = np.clip(0.16 + 0.18 * n_mb + 0.15 * vein, 0.08, 0.55)
    manifest.append(save_pbr_set(out_dir, "mansion_marble_hearth", albedo, height, rough, 2.0))

    # 6. Mansion crimson velvet
    n_vel = fbm(seed=601, base_grid=24)
    weave = (np.sin(xx * 180 * np.pi) * np.sin(yy * 180 * np.pi)) * 0.08
    albedo = np.stack(
        [0.34 + 0.12 * n_vel + weave, 0.04 + 0.02 * n_vel, 0.06 + 0.02 * n_vel], axis=-1
    )
    height = 0.6 + 0.25 * n_vel + weave
    rough = np.clip(0.78 + 0.15 * n_vel, 0.55, 0.98)
    manifest.append(save_pbr_set(out_dir, "mansion_velvet_crimson", albedo, height, rough, 2.5))

    # 7. Mansion Persian rug
    n_rug = fbm(seed=701, base_grid=16)
    border = (xx < 0.1) | (xx > 0.9) | (yy < 0.1) | (yy > 0.9)
    medallion = ((xx - 0.5) ** 2 + (yy - 0.5) ** 2) < 0.07
    motif = np.sin(xx * 24 * np.pi) * np.sin(yy * 24 * np.pi) > 0.15
    albedo = np.zeros((TEX_SIZE, TEX_SIZE, 3), dtype=np.float32)
    albedo[:] = [0.36, 0.09, 0.08]
    albedo[motif] = [0.55, 0.39, 0.16]
    albedo[border] = [0.12, 0.16, 0.24]
    albedo[medallion] = [0.16, 0.21, 0.30]
    albedo *= (0.78 + 0.32 * n_rug)[..., None]
    height = 0.55 + 0.2 * motif.astype(np.float32) + 0.15 * n_rug
    rough = np.clip(0.85 + 0.12 * n_rug, 0.65, 0.98)
    manifest.append(save_pbr_set(out_dir, "mansion_rug_persian", albedo, height, rough, 2.5))

    # 8. Hospital grimy floor tile
    n_hf = fbm(seed=801, base_grid=10)
    tiles = 6
    gx = np.abs((xx * tiles) % 1.0 - 0.5) > 0.48
    gy = np.abs((yy * tiles) % 1.0 - 0.5) > 0.48
    grout = np.logical_or(gx, gy).astype(np.float32)
    tile_var = ((np.floor(xx * tiles) * 5 + np.floor(yy * tiles) * 3) % 7) / 7.0
    grime = np.maximum(0.0, n_hf - 0.45) * 1.1
    base_t = 0.58 - 0.08 * tile_var - 0.26 * grime
    albedo = np.stack([base_t * 0.92, base_t * 0.96, base_t * 0.91], axis=-1)
    albedo = albedo * (1.0 - grout[..., None] * 0.65)
    height = 0.85 - 0.6 * grout - 0.12 * grime
    rough = np.clip(0.32 + 0.42 * grime + 0.45 * grout, 0.18, 0.95)
    manifest.append(save_pbr_set(out_dir, "hospital_tile_floor", albedo, height, rough, 4.0))

    # 9. Hospital institutional peeling wall
    n_hw = fbm(seed=901, base_grid=8)
    n_hp = fbm(seed=902, base_grid=18)
    peel_h = np.clip((n_hp - 0.68) * 7.0, 0.0, 1.0)
    paint = np.stack([0.46 - 0.1 * n_hw, 0.53 - 0.1 * n_hw, 0.48 - 0.09 * n_hw], axis=-1)
    concrete = np.stack([0.36, 0.35, 0.33], axis=-1) * (0.7 + 0.4 * n_hw[..., None])
    albedo = paint * (1.0 - peel_h[..., None]) + concrete * peel_h[..., None]
    height = 0.78 - 0.42 * peel_h + 0.08 * n_hw
    rough = np.clip(0.58 + 0.32 * peel_h + 0.1 * n_hw, 0.4, 0.96)
    manifest.append(save_pbr_set(out_dir, "hospital_wall_paint", albedo, height, rough, 4.0))

    # 10. Hospital acoustic ceiling
    n_ac = fbm(seed=1001, base_grid=32)
    grid_c = (np.abs((xx * 4) % 1.0 - 0.5) > 0.475) | (np.abs((yy * 4) % 1.0 - 0.5) > 0.475)
    stain_c = fbm(seed=1002, base_grid=6)
    base_c = 0.64 - 0.25 * np.maximum(0.0, stain_c - 0.5) * 2.0 - 0.12 * n_ac
    albedo = np.stack([base_c * 0.96, base_c * 0.95, base_c * 0.90], axis=-1)
    albedo[grid_c] = [0.45, 0.45, 0.45]
    height = 0.7 + 0.2 * grid_c.astype(np.float32) - 0.18 * n_ac
    rough = np.clip(0.85 + 0.1 * n_ac - 0.4 * grid_c.astype(np.float32), 0.3, 0.98)
    manifest.append(save_pbr_set(out_dir, "hospital_ceiling_acoustic", albedo, height, rough, 3.5))

    # 11. Brushed stainless steel
    n_st = fbm(seed=1101, base_grid=16)
    streak = _tileable_noise(TEX_SIZE, 128, seed=1102)
    # Stretch horizontally for brushed grain
    streak_row = np.mean(streak, axis=1, keepdims=True) * 0.6 + streak * 0.4
    val_s = 0.58 + 0.16 * streak_row + 0.08 * n_st
    albedo = np.stack([val_s * 0.95, val_s * 0.97, val_s], axis=-1)
    height = 0.5 + 0.2 * streak_row + 0.1 * n_st
    rough = np.clip(0.24 + 0.22 * n_st, 0.15, 0.6)
    manifest.append(save_pbr_set(out_dir, "hospital_metal_brushed", albedo, height, rough, 2.0))

    # 12. Bunker reinforced concrete
    n_bc = fbm(seed=1201, base_grid=8)
    n_bc2 = fbm(seed=1202, base_grid=32)
    tie_holes = (
        ((np.abs((xx * 2) % 1.0 - 0.5) < 0.03) & (np.abs((yy * 2) % 1.0 - 0.5) < 0.03))
    ).astype(np.float32)
    rust_streak = np.clip((n_bc - 0.62) * 3.0, 0.0, 1.0)
    base_bc = 0.32 + 0.14 * n_bc + 0.08 * n_bc2 - 0.22 * tie_holes
    albedo = np.stack(
        [base_bc + 0.14 * rust_streak, base_bc + 0.05 * rust_streak, base_bc], axis=-1
    )
    height = 0.72 + 0.16 * n_bc2 - 0.55 * tie_holes
    rough = np.clip(0.76 + 0.18 * n_bc, 0.55, 0.98)
    manifest.append(save_pbr_set(out_dir, "bunker_concrete_reinforced", albedo, height, rough, 5.0))

    # 13. Bunker diamond plate steel
    n_dp = fbm(seed=1301, base_grid=12)
    cell_x = (xx * 16) % 1.0 - 0.5
    cell_y = (yy * 16) % 1.0 - 0.5
    alt = ((np.floor(xx * 16) + np.floor(yy * 16)) % 2) == 0
    d1 = (np.abs(cell_x) < 0.32) & (np.abs(cell_y) < 0.11)
    d2 = (np.abs(cell_y) < 0.32) & (np.abs(cell_x) < 0.11)
    diamond = np.where(alt, d1, d2).astype(np.float32)
    rust_d = np.clip((n_dp - 0.58) * 2.5, 0.0, 1.0)
    base_dp = 0.22 + 0.16 * diamond + 0.06 * n_dp
    albedo = np.stack(
        [base_dp + 0.18 * rust_d, base_dp + 0.07 * rust_d, base_dp + 0.01 * rust_d], axis=-1
    )
    height = 0.4 + 0.5 * diamond + 0.08 * n_dp
    rough = np.clip(0.45 - 0.15 * diamond + 0.35 * rust_d, 0.2, 0.92)
    manifest.append(save_pbr_set(out_dir, "bunker_metal_floorplate", albedo, height, rough, 4.5))

    # 14. Bunker painted industrial steel
    n_bs = fbm(seed=1401, base_grid=10)
    seam_b = (np.abs((xx * 2) % 1.0 - 0.5) > 0.485) | (np.abs((yy * 2) % 1.0 - 0.5) > 0.485)
    chip = np.clip((n_bs - 0.68) * 6.0, 0.0, 1.0)
    paint_b = np.stack([0.23, 0.27, 0.24], axis=-1) * (0.8 + 0.3 * n_bs[..., None])
    metal_b = np.stack([0.42, 0.38, 0.34], axis=-1)
    albedo = paint_b * (1.0 - chip[..., None]) + metal_b * chip[..., None]
    albedo[seam_b] *= 0.45
    height = 0.72 - 0.3 * chip - 0.45 * seam_b.astype(np.float32)
    rough = np.clip(0.55 - 0.22 * chip + 0.2 * n_bs, 0.25, 0.9)
    manifest.append(save_pbr_set(out_dir, "bunker_steel_painted", albedo, height, rough, 4.0))

    # 15. Bunker hazard stripe
    n_hz = fbm(seed=1501, base_grid=16)
    stripe = ((xx * 6 + yy * 6) % 1.0) < 0.5
    albedo = np.where(
        stripe[..., None],
        np.array([0.78, 0.58, 0.08], dtype=np.float32),
        np.array([0.09, 0.09, 0.09], dtype=np.float32),
    )
    wear = np.clip((n_hz - 0.62) * 3.0, 0.0, 0.65)
    albedo = albedo * (1.0 - wear[..., None]) + 0.22 * wear[..., None]
    height = 0.65 - 0.25 * wear
    rough = np.clip(0.45 + 0.35 * wear, 0.25, 0.9)
    manifest.append(save_pbr_set(out_dir, "bunker_hazard_stripe", albedo, height, rough, 3.0))

    # 16. Hotel ornate geometric carpet (Overlook-inspired)
    n_hc = fbm(seed=1601, base_grid=16)
    # Hexagonal/chevron geometric pattern
    pat1 = np.abs(np.sin(xx * 8 * np.pi) + np.cos(yy * 8 * np.pi))
    albedo = np.zeros((TEX_SIZE, TEX_SIZE, 3), dtype=np.float32)
    albedo[:] = [0.42, 0.07, 0.06]
    albedo[pat1 > 1.05] = [0.68, 0.32, 0.07]
    albedo[pat1 < 0.35] = [0.16, 0.07, 0.05]
    albedo *= (0.76 + 0.32 * n_hc)[..., None]
    height = 0.5 + 0.25 * (pat1 > 1.05).astype(np.float32) + 0.15 * n_hc
    rough = np.clip(0.86 + 0.1 * n_hc, 0.7, 0.98)
    manifest.append(save_pbr_set(out_dir, "hotel_carpet_ornate", albedo, height, rough, 3.0))

    # 17. Hotel striped wallpaper
    n_hw2 = fbm(seed=1701, base_grid=8)
    stripe_h = (np.sin(xx * 24 * np.pi) > 0.0).astype(np.float32)
    albedo = np.stack(
        [0.44 + 0.08 * stripe_h, 0.38 + 0.07 * stripe_h, 0.26 + 0.04 * stripe_h], axis=-1
    ) * (0.75 + 0.32 * n_hw2[..., None])
    height = 0.65 + 0.12 * stripe_h + 0.1 * n_hw2
    rough = np.clip(0.68 + 0.2 * n_hw2, 0.45, 0.95)
    manifest.append(save_pbr_set(out_dir, "hotel_wall_striped", albedo, height, rough, 3.0))

    # 18. Hotel polished mahogany
    n_mh = fbm(seed=1801, base_grid=12)
    grain_m = np.sin((yy * 32.0 + n_mh * 5.0) * np.pi) * 0.5 + 0.5
    val_m = 0.18 + 0.14 * grain_m + 0.05 * n_mh
    albedo = np.stack([val_m * 1.1, val_m * 0.42, val_m * 0.22], axis=-1)
    height = 0.65 + 0.15 * grain_m
    rough = np.clip(0.24 + 0.16 * n_mh, 0.12, 0.55)
    manifest.append(save_pbr_set(out_dir, "hotel_wood_mahogany", albedo, height, rough, 2.5))

    # 19. Hotel checkered marble lobby floor
    n_hl = fbm(seed=1901, base_grid=8)
    chk = ((np.floor(xx * 4) + np.floor(yy * 4)) % 2) == 0
    vein_l = np.exp(-np.abs(np.sin((xx * 4 + yy * 3 + n_hl * 2.5) * np.pi)) * 16.0)
    grout_l = (np.abs((xx * 4) % 1.0 - 0.5) > 0.485) | (np.abs((yy * 4) % 1.0 - 0.5) > 0.485)
    light_m = np.stack([0.74 - 0.15 * vein_l, 0.72 - 0.15 * vein_l, 0.68 - 0.14 * vein_l], axis=-1)
    dark_m = np.stack([0.09 + 0.3 * vein_l, 0.09 + 0.28 * vein_l, 0.10 + 0.26 * vein_l], axis=-1)
    albedo = np.where(chk[..., None], light_m, dark_m)
    albedo[grout_l] = [0.22, 0.21, 0.20]
    height = 0.85 - 0.5 * grout_l.astype(np.float32) - 0.05 * vein_l
    rough = np.clip(0.18 + 0.18 * n_hl + 0.5 * grout_l.astype(np.float32), 0.1, 0.85)
    manifest.append(save_pbr_set(out_dir, "hotel_tile_lobby", albedo, height, rough, 3.0))

    # 20. Exterior weathered ashlar stone with moss
    n_st_ext = fbm(seed=2001, base_grid=8)
    moss = np.clip((fbm(seed=2002, base_grid=10) - 0.58) * 3.5, 0.0, 1.0)
    row_s = np.floor(yy * 6)
    x_s = (xx + (row_s % 2) * 0.25) % 1.0
    seam_s = (np.abs((yy * 6) % 1.0 - 0.5) > 0.47) | (np.abs((x_s * 3) % 1.0 - 0.5) > 0.48)
    base_s = 0.26 + 0.14 * n_st_ext
    stone_col = np.stack([base_s * 0.92, base_s * 0.90, base_s * 0.88], axis=-1)
    moss_col = np.stack([0.12, 0.22, 0.10], axis=-1)
    albedo = stone_col * (1.0 - moss[..., None] * 0.65) + moss_col * (moss[..., None] * 0.65)
    albedo[seam_s] *= 0.4
    height = 0.78 - 0.55 * seam_s.astype(np.float32) + 0.12 * n_st_ext
    rough = np.clip(0.75 + 0.2 * n_st_ext, 0.5, 0.98)
    manifest.append(save_pbr_set(out_dir, "exterior_stone_moss", albedo, height, rough, 5.0))

    # 21. Exterior rain-slicked earth & overgrown grass
    n_gr = fbm(seed=2101, base_grid=10)
    n_gr2 = fbm(seed=2102, base_grid=32)
    grass_patch = np.clip((n_gr - 0.42) * 2.4, 0.0, 1.0)
    mud_col = np.stack([0.12 + 0.06 * n_gr2, 0.10 + 0.05 * n_gr2, 0.08 + 0.04 * n_gr2], axis=-1)
    grass_col = np.stack([0.11 + 0.08 * n_gr2, 0.19 + 0.12 * n_gr2, 0.09 + 0.05 * n_gr2], axis=-1)
    albedo = mud_col * (1.0 - grass_patch[..., None]) + grass_col * grass_patch[..., None]
    height = 0.5 + 0.35 * n_gr2
    rough = np.clip(0.45 + 0.45 * grass_patch - 0.2 * (1 - grass_patch), 0.2, 0.96)
    manifest.append(save_pbr_set(out_dir, "exterior_ground_mud", albedo, height, rough, 4.0))

    # 22. Aged dark brick
    n_bk = fbm(seed=2201, base_grid=12)
    row_b = np.floor(yy * 10)
    x_b = (xx + (row_b % 2) * 0.25) % 1.0
    mortar = (np.abs((yy * 10) % 1.0 - 0.5) > 0.45) | (np.abs((x_b * 4) % 1.0 - 0.5) > 0.47)
    brick_var = ((row_b * 7 + np.floor(x_b * 4) * 11) % 9) / 9.0
    albedo = np.stack([0.28 + 0.12 * brick_var, 0.12 + 0.05 * n_bk, 0.10 + 0.04 * n_bk], axis=-1)
    albedo[mortar] = [0.35, 0.33, 0.30]
    albedo *= (0.75 + 0.3 * n_bk)[..., None]
    height = 0.8 - 0.55 * mortar.astype(np.float32) + 0.1 * n_bk
    rough = np.clip(0.74 + 0.2 * n_bk, 0.5, 0.98)
    manifest.append(save_pbr_set(out_dir, "brick_aged", albedo, height, rough, 4.5))

    # 23. Arctic snow & packed ice
    n_sn = fbm(seed=2301, base_grid=8)
    n_sn2 = fbm(seed=2302, base_grid=24)
    val_sn = 0.72 + 0.18 * n_sn + 0.08 * n_sn2
    albedo = np.stack([val_sn * 0.92, val_sn * 0.96, val_sn], axis=-1)
    height = 0.55 + 0.3 * n_sn + 0.15 * n_sn2
    rough = np.clip(0.32 + 0.35 * n_sn2, 0.15, 0.85)
    manifest.append(save_pbr_set(out_dir, "exterior_snow_ice", albedo, height, rough, 3.0))

    return manifest
