# Unreal Engine 5 – AAA Horror Character Pipeline

This guide covers upgrading the characters defined in `src/data/gameData.ts` (**Evil Nun / Sister Agatha**, **Cursed Santa**, **Little Ghost Girl / Clara**, and **The Survivor**) into photorealistic, AAA-quality Unreal Engine 5.4+ characters using **MetaHuman + Blender / Marvelous Designer + Substance 3D Painter**.

---

## 1. Character-by-Character Visual & Anatomy Targets

### A. Evil Nun (`Sister Agatha of the Bell Tower`)
- **Face (MetaHuman)**:
  - Base: Aged female preset (55–65 yrs), hollowed cheeks, pronounced nasolabial folds, deep-set eye sockets.
  - Skin: Pale, bloodless ivory (`Desaturated +15%`), high pore/wrinkle detail, dark under-eye rings, subtle cracked-lip roughness.
  - Eyes: Pale clouded grey/hazel iris, heightened sclera micro-veining, glossy cornea (`IOR 1.38`) for sharp flashlight catchlights.
- **Costume (Blender / Marvelous Designer → Chaos Cloth)**:
  - Heavy matte black wool habit (`Roughness 0.80–0.92`, subtle dampness `Roughness 0.45` near frayed hem).
  - Aged off-white wimple & collar (`#C8C4BA` base albedo, never pure white, to prevent clipping under flashlight).
  - Separate outer veil section bound to **Chaos Cloth** (`Backstop` enabled, `Damping 0.35`, `Gravity Scale 1.1`).
- **Posture & Horror Tells**:
  - Slight forward thoracic hunch (`spine_03` pitch `+8°`), head tilted `6°` during `Investigate`, wide unblinking stare during `Chase`.

### B. Cursed Santa (`The Frostbitten Watchman`)
- **Face & Body (MetaHuman)**:
  - Heavy-set male preset, frostbitten nose/cheeks (bluish-red capillary mottling), matted grey-white beard (`Groom` hair asset with frost dust).
- **Costume**:
  - Soot-stained crimson wool coat (`Roughness 0.82`), tarnished brass belt buckle, heavy leather boots, and a swinging **Iron Lantern** attached to `hand_l_socket` with a warm flickering `PointLight`.

### C. Little Ghost Girl (`Clara of the Orphanage`)
- **Face & Body (MetaHuman)**:
  - Child/adolescent female preset, translucent pale skin with subtle cyan **Subsurface Scattering** tint, dark hollow eyes, faint ash smudges.
- **Costume**:
  - Torn 1920s orphanage pinafore dress with **Chaos Cloth** hem, carrying a glowing golden ornament (`hand_r_socket`).

### D. The Survivor (First-Person Arms & Hands)
- **Rig**:
  - MetaHuman body stripped to **arms + hands + sleeves** (`SK_Survivor_FP`) for first-person view.
  - Articulated finger phalanges gripping the **Tactical Flashlight** (`hand_r_flashlight_socket`) and interacting with doors/drawers.

---

## 2. Blender → UE5 FBX Export & Import Checklist

1. **Scale & Orientation**:
   - Blender scene units: `Metric`, Unit Scale `0.01` (matches UE5 `1 unit = 1 cm`).
   - Forward: `-Y`, Up: `Z`.
2. **Armature & Weights**:
   - Bind custom clothing (habit, veil, coat, dress) to the exact MetaHuman `root` → `pelvis` → `spine_01..05` → `head` hierarchy.
   - Export **Selected Objects** (`Armature` + `Mesh`), `Smoothing: Face`, **disable** `Add Leaf Bones`.
3. **UE5 FBX Import Settings**:
   - `Skeletal Mesh`: Checked
   - `Skeleton`: Select `metahuman_base_skel`
   - `Import Morph Targets`: Checked (preserves ARKit facial expressions)
   - `Normal Import Method`: `Import Normals and Tangents` (MikkTSpace)

---

## 3. Photorealistic Skin & Fabric Materials in UE5

### Skin Material (`MI_EvilNun_Skin`)
- **Shading Model**: `Subsurface Profile` (assign `SP_HorrorPaleSkin`).
- **Subsurface Profile Settings**:
  - `Scatter Radius`: `1.2`
  - `Subsurface Color`: Desaturated cool-rose (`#8E6460`) so flashlight beams create realistic thin-edge scattering on ears/nostrils without looking rosy or alive.
  - `Specular`: `0.42` (prevents plastic shine; use a 4K `Roughness` map `0.38–0.65` with oilier T-zone and drier cheeks).

### Fabric Material (`MI_NunHabit_Wool`)
- **Shading Model**: `Cloth` (for subtle fuzz/sheen at grazing flashlight angles).
- **Fuzz Color**: `#1A1C22`, `Cloth` factor `0.35`.
- **Detail Normal**: Tiled 2K wool weave normal (`UV Tiling 18x18`) blended with macro fold normal map.

---

## 4. Chaos Cloth Setup (Veil & Skirt)

1. Open `SK_EvilNun` → **Section Selection**.
2. Right-click the **Veil** material section → **Create Clothing Data from Section** (`Cloth_Veil`).
3. Activate **Cloth Paint**:
   - **Max Distance = `0`** on crown, forehead band, and shoulder seam (pinned).
   - **Max Distance = `18–40`** along the back veil and lower robe hem.
4. Repeat for **Lower Habit Skirt** with `Backstop Distance = 2.0` against the leg capsules in `PA_EvilNun` so the robe never clips through knees during `Chase`.

---

## 5. Animation Blueprint (`ABP_EvilNun`)

### AnimGraph Structure
```text
[BS_Locomotion (Speed)] ──▶ [Layered Blend Per Bone (spine_02)] ──▶ [LookAt (head -> PlayerPos)] ──▶ [Inertialization] ──▶ [Output Pose]
                                  ▲
                          [Slot 'UpperBody' / 'FullBody' Montages]
```

- **`BS_Locomotion` (1D BlendSpace, Axis: `GroundSpeed`)**:
  - `0`: `A_Nun_Idle_Tense`
  - `140`: `A_Nun_Stalk_Walk`
  - `230`: `A_Nun_Investigate_Walk`
  - `420`: `A_Nun_Chase_Sprint`
- **Head Tracking (`Look At` Bone Node)**:
  - Bone to Modify: `head` (and a second `Look At` on `neck_01` at `0.4` alpha).
  - Target: `PlayerCameraLocation` when `bCanSeePlayer || bInvestigating`.
  - Clamp: `Look At Clamp = 50°` so her head never twists unnaturally.
- **Facial Animation (`Face_AnimBP`)**:
  - Drive **Blink** curve with a randomized timer (`2.5s–6.0s`), **Eye Saccades** (`CTRL_L_eye`, `CTRL_R_eye`), and an additive **Snarl/Jaw Open** pose (`0.0–0.65`) when `AIState == Chase`.
- **Jumpscare Montage (`AM_EvilNun_Jumpscare`)**:
  - Played on `FullBody` slot when distance `< 115 cm`; attach player camera to `EvilNun.head_camera_socket` for `0.85s` with camera shake.

---

## 6. LOD & Collision Optimization (PC + Mobile/Android)

| LOD | Screen Size | Triangle Budget | Cloth Sim | Facial Rig |
| --- | --- | --- | --- | --- |
| LOD0 | `> 0.45` | ~45,000 tris | Enabled | Full 52+ blendshapes |
| LOD1 | `0.25 – 0.45` | ~24,000 tris | Enabled | Reduced blendshapes |
| LOD2 | `0.10 – 0.25` | ~12,000 tris | Disabled (baked) | Blink + Jaw only |
| LOD3+ | `< 0.10` | ~5,000 tris | Disabled | Static |

- **Collision (`PA_EvilNun`)**: Tight capsules on `pelvis`, `spine_02`, `head`, `thigh_l/r`, `calf_l/r` for accurate flashlight raycasts and zero wall clipping.
- **Flashlight Compatibility**: Player `SpotLightComponent` uses `Cast Shadows = true`, `Outer Cone = 32°`, `Inner Cone = 16°`, `Volumetric Scattering Intensity = 1.2` with `ExponentialHeightFog` (`Volumetric Fog = true`).
