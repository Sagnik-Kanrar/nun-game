"""
Pure Python + NumPy glTF 2.0 Binary (.glb) Builder.
Generates clean, multi-part, bevelled, UV-mapped 3D models with PBR materials.
"""

import json
import struct
import os
from typing import Dict, List, Optional, Tuple
import numpy as np


def _pad4(data: bytes) -> bytes:
    rem = len(data) % 4
    return data + (b"\x00" * (4 - rem) if rem else b"")


def _pad4_space(data: bytes) -> bytes:
    rem = len(data) % 4
    return data + (b" " * (4 - rem) if rem else b"")


class MeshBuilder:
    """Accumulates triangle geometry (positions, normals, UVs, indices) for a single primitive."""

    def __init__(self, material_name: str = "default"):
        self.material_name = material_name
        self.positions: List[np.ndarray] = []
        self.normals: List[np.ndarray] = []
        self.uvs: List[np.ndarray] = []
        self.indices: List[np.ndarray] = []
        self.vertex_count = 0

    def add_raw(
        self,
        pos: np.ndarray,
        norm: np.ndarray,
        uv: np.ndarray,
        idx: np.ndarray,
    ) -> "MeshBuilder":
        pos = np.asarray(pos, dtype=np.float32).reshape(-1, 3)
        norm = np.asarray(norm, dtype=np.float32).reshape(-1, 3)
        uv = np.asarray(uv, dtype=np.float32).reshape(-1, 2)
        idx = np.asarray(idx, dtype=np.uint32).reshape(-1) + self.vertex_count
        self.positions.append(pos)
        self.normals.append(norm)
        self.uvs.append(uv)
        self.indices.append(idx)
        self.vertex_count += len(pos)
        return self

    def add_box(
        self,
        size: Tuple[float, float, float],
        center: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        bevel: float = 0.0,
        uv_scale: float = 1.0,
        rot_euler: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> "MeshBuilder":
        """Adds an axis-aligned or rotated box, optionally with chamfered/bevelled edges."""
        sx, sy, sz = size
        if bevel <= 0.0 or min(sx, sy, sz) <= bevel * 2.5:
            return self._add_sharp_box(size, center, uv_scale, rot_euler)
        return self._add_bevelled_box(size, center, bevel, uv_scale, rot_euler)

    def _apply_transform(
        self,
        pts: np.ndarray,
        norms: np.ndarray,
        center: Tuple[float, float, float],
        rot_euler: Tuple[float, float, float],
    ) -> Tuple[np.ndarray, np.ndarray]:
        rx, ry, rz = rot_euler
        if rx != 0.0 or ry != 0.0 or rz != 0.0:
            cx, sx_r = np.cos(rx), np.sin(rx)
            cy, sy_r = np.cos(ry), np.sin(ry)
            cz, sz_r = np.cos(rz), np.sin(rz)
            mx = np.array([[1, 0, 0], [0, cx, -sx_r], [0, sx_r, cx]], dtype=np.float32)
            my = np.array([[cy, 0, sy_r], [0, 1, 0], [-sy_r, 0, cy]], dtype=np.float32)
            mz = np.array([[cz, -sz_r, 0], [sz_r, cz, 0], [0, 0, 1]], dtype=np.float32)
            rot = mz @ my @ mx
            pts = pts @ rot.T
            norms = norms @ rot.T
        pts = pts + np.array(center, dtype=np.float32)
        return pts, norms

    def _add_sharp_box(
        self,
        size: Tuple[float, float, float],
        center: Tuple[float, float, float],
        uv_scale: float,
        rot_euler: Tuple[float, float, float],
    ) -> "MeshBuilder":
        hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        faces = [
            # +Z
            ([(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)], (0, 0, 1), size[0], size[1]),
            # -Z
            ([(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)], (0, 0, -1), size[0], size[1]),
            # +X
            ([(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)], (1, 0, 0), size[2], size[1]),
            # -X
            ([(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)], (-1, 0, 0), size[2], size[1]),
            # +Y
            ([(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)], (0, 1, 0), size[0], size[2]),
            # -Y
            ([(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)], (0, -1, 0), size[0], size[2]),
        ]
        all_p, all_n, all_uv, all_i = [], [], [], []
        v_off = 0
        for corners, nrm, uw, uh in faces:
            all_p.extend(corners)
            all_n.extend([nrm] * 4)
            u, v = uw * uv_scale, uh * uv_scale
            all_uv.extend([(0, 0), (u, 0), (u, v), (0, v)])
            all_i.extend([v_off, v_off + 1, v_off + 2, v_off, v_off + 2, v_off + 3])
            v_off += 4
        p_arr = np.array(all_p, dtype=np.float32)
        n_arr = np.array(all_n, dtype=np.float32)
        p_arr, n_arr = self._apply_transform(p_arr, n_arr, center, rot_euler)
        return self.add_raw(p_arr, n_arr, np.array(all_uv, dtype=np.float32), np.array(all_i, dtype=np.uint32))

    def _add_bevelled_box(
        self,
        size: Tuple[float, float, float],
        center: Tuple[float, float, float],
        bevel: float,
        uv_scale: float,
        rot_euler: Tuple[float, float, float],
    ) -> "MeshBuilder":
        # Generate a clean 3x3x3 grid of subdivided cube vertices pushed to a rounded/chamfered box
        hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        b = min(bevel, hx * 0.35, hy * 0.35, hz * 0.35)
        ix, iy, iz = hx - b, hy - b, hz - b

        # 4x4 grid per face -> smooth chamfered edges
        steps = [-1.0, -0.72, 0.72, 1.0]
        # Actually build via superellipsoid-like clamping on a 6-face grid
        n_seg = 3
        u_vals = np.linspace(-1.0, 1.0, n_seg + 1)
        all_p, all_n, all_uv, all_i = [], [], [], []
        v_off = 0

        def map_pt(px: float, py: float, pz: float) -> Tuple[np.ndarray, np.ndarray]:
            # Map unit cube point to chamfered box
            ax = px * hx
            ay = py * hy
            az = pz * hz
            cx = np.clip(ax, -ix, ix)
            cy = np.clip(ay, -iy, iy)
            cz = np.clip(az, -iz, iz)
            dx, dy, dz = ax - cx, ay - cy, az - cz
            d_len = np.sqrt(dx * dx + dy * dy + dz * dz)
            if d_len > 1e-6:
                scale = b / d_len
                pos = np.array([cx + dx * scale, cy + dy * scale, cz + dz * scale], dtype=np.float32)
                nrm = np.array([dx / d_len, dy / d_len, dz / d_len], dtype=np.float32)
            else:
                pos = np.array([ax, ay, az], dtype=np.float32)
                nrm = np.array([0.0, 1.0, 0.0], dtype=np.float32)
            return pos, nrm

        # 6 faces
        face_axes = [
            (0, 1, 2, 1.0, size[0], size[1]),
            (0, 1, 2, -1.0, size[0], size[1]),
            (2, 1, 0, 1.0, size[2], size[1]),
            (2, 1, 0, -1.0, size[2], size[1]),
            (0, 2, 1, 1.0, size[0], size[2]),
            (0, 2, 1, -1.0, size[0], size[2]),
        ]
        for ax_u, ax_v, ax_w, w_sign, uw, vh in face_axes:
            grid_idx = np.zeros((n_seg + 1, n_seg + 1), dtype=np.uint32)
            for j, vv in enumerate(u_vals):
                for i, uu in enumerate(u_vals):
                    raw = [0.0, 0.0, 0.0]
                    # Flip u when negative face so winding stays CCW
                    u_coord = uu if (w_sign > 0) ^ (ax_w == 0) else -uu
                    if ax_w == 1:
                        u_coord = uu if w_sign > 0 else -uu
                        v_coord = -vv if w_sign > 0 else vv
                    else:
                        v_coord = vv
                    raw[ax_u] = u_coord
                    raw[ax_v] = v_coord
                    raw[ax_w] = w_sign
                    pos, nrm = map_pt(raw[0], raw[1], raw[2])
                    if np.linalg.norm(nrm) < 0.5:
                        nrm = np.zeros(3, dtype=np.float32)
                        nrm[ax_w] = w_sign
                    all_p.append(pos)
                    all_n.append(nrm)
                    all_uv.append(((uu * 0.5 + 0.5) * uw * uv_scale, (vv * 0.5 + 0.5) * vh * uv_scale))
                    grid_idx[j, i] = v_off
                    v_off += 1
            for j in range(n_seg):
                for i in range(n_seg):
                    a, b_i, c, d = grid_idx[j, i], grid_idx[j, i + 1], grid_idx[j + 1, i + 1], grid_idx[j + 1, i]
                    all_i.extend([a, b_i, c, a, c, d])

        p_arr = np.array(all_p, dtype=np.float32)
        n_arr = np.array(all_n, dtype=np.float32)
        p_arr, n_arr = self._apply_transform(p_arr, n_arr, center, rot_euler)
        return self.add_raw(p_arr, n_arr, np.array(all_uv, dtype=np.float32), np.array(all_i, dtype=np.uint32))

    def add_cylinder(
        self,
        radius_top: float,
        radius_bottom: float,
        height: float,
        segments: int = 16,
        center: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        rot_euler: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        cap_top: bool = True,
        cap_bottom: bool = True,
        uv_scale: float = 1.0,
    ) -> "MeshBuilder":
        hh = height * 0.5
        all_p, all_n, all_uv, all_i = [], [], [], []
        v_off = 0

        # Side wall
        slope = (radius_bottom - radius_top) / max(height, 1e-5)
        for j, (y, r) in enumerate([(-hh, radius_bottom), (hh, radius_top)]):
            for i in range(segments + 1):
                ang = (i / segments) * 2.0 * np.pi
                ca, sa = np.cos(ang), np.sin(ang)
                all_p.append((r * ca, y, r * sa))
                n = np.array([ca, slope, sa], dtype=np.float32)
                n /= max(np.linalg.norm(n), 1e-6)
                all_n.append(tuple(n))
                all_uv.append(((i / segments) * 2.0 * np.pi * max(radius_top, radius_bottom) * uv_scale, j * height * uv_scale))
        for i in range(segments):
            a = v_off + i
            b = v_off + i + 1
            c = v_off + (segments + 1) + i + 1
            d = v_off + (segments + 1) + i
            all_i.extend([a, c, b, a, d, c])
        v_off += 2 * (segments + 1)

        if cap_top and radius_top > 1e-5:
            c_idx = v_off
            all_p.append((0.0, hh, 0.0))
            all_n.append((0.0, 1.0, 0.0))
            all_uv.append((0.5 * uv_scale, 0.5 * uv_scale))
            v_off += 1
            for i in range(segments + 1):
                ang = (i / segments) * 2.0 * np.pi
                ca, sa = np.cos(ang), np.sin(ang)
                all_p.append((radius_top * ca, hh, radius_top * sa))
                all_n.append((0.0, 1.0, 0.0))
                all_uv.append(((ca * 0.5 + 0.5) * radius_top * 2 * uv_scale, (sa * 0.5 + 0.5) * radius_top * 2 * uv_scale))
            for i in range(segments):
                all_i.extend([c_idx, v_off + i + 1, v_off + i])
            v_off += segments + 1

        if cap_bottom and radius_bottom > 1e-5:
            c_idx = v_off
            all_p.append((0.0, -hh, 0.0))
            all_n.append((0.0, -1.0, 0.0))
            all_uv.append((0.5 * uv_scale, 0.5 * uv_scale))
            v_off += 1
            for i in range(segments + 1):
                ang = (i / segments) * 2.0 * np.pi
                ca, sa = np.cos(ang), np.sin(ang)
                all_p.append((radius_bottom * ca, -hh, radius_bottom * sa))
                all_n.append((0.0, -1.0, 0.0))
                all_uv.append(((ca * 0.5 + 0.5) * radius_bottom * 2 * uv_scale, (sa * 0.5 + 0.5) * radius_bottom * 2 * uv_scale))
            for i in range(segments):
                all_i.extend([c_idx, v_off + i, v_off + i + 1])
            v_off += segments + 1

        p_arr = np.array(all_p, dtype=np.float32)
        n_arr = np.array(all_n, dtype=np.float32)
        p_arr, n_arr = self._apply_transform(p_arr, n_arr, center, rot_euler)
        return self.add_raw(p_arr, n_arr, np.array(all_uv, dtype=np.float32), np.array(all_i, dtype=np.uint32))

    def add_sphere(
        self,
        radius: float,
        center: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        rings: int = 10,
        sectors: int = 16,
        scale: Tuple[float, float, float] = (1.0, 1.0, 1.0),
    ) -> "MeshBuilder":
        all_p, all_n, all_uv, all_i = [], [], [], []
        for r in range(rings + 1):
            phi = np.pi * r / rings
            y = np.cos(phi)
            sr = np.sin(phi)
            for s in range(sectors + 1):
                theta = 2.0 * np.pi * s / sectors
                x = sr * np.cos(theta)
                z = sr * np.sin(theta)
                px = center[0] + x * radius * scale[0]
                py = center[1] + y * radius * scale[1]
                pz = center[2] + z * radius * scale[2]
                nx, ny, nz = x / max(scale[0], 1e-4), y / max(scale[1], 1e-4), z / max(scale[2], 1e-4)
                nl = np.sqrt(nx * nx + ny * ny + nz * nz)
                all_p.append((px, py, pz))
                all_n.append((nx / nl, ny / nl, nz / nl))
                all_uv.append((s / sectors, r / rings))
        for r in range(rings):
            for s in range(sectors):
                a = r * (sectors + 1) + s
                b = a + 1
                c = a + (sectors + 1) + 1
                d = a + (sectors + 1)
                all_i.extend([a, d, b, b, d, c])
        return self.add_raw(
            np.array(all_p, dtype=np.float32),
            np.array(all_n, dtype=np.float32),
            np.array(all_uv, dtype=np.float32),
            np.array(all_i, dtype=np.uint32),
        )

    def add_lathe(
        self,
        profile: List[Tuple[float, float]],
        segments: int = 16,
        center: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        uv_scale: float = 1.0,
    ) -> "MeshBuilder":
        """Revolves a 2D (radius, y) profile around the Y axis."""
        all_p, all_n, all_uv, all_i = [], [], [], []
        n_pts = len(profile)
        for j, (r, y) in enumerate(profile):
            # Compute profile tangent for normal
            r_prev, y_prev = profile[max(0, j - 1)]
            r_next, y_next = profile[min(n_pts - 1, j + 1)]
            dr, dy = r_next - r_prev, y_next - y_prev
            nr, ny = dy, -dr
            ln = max(np.hypot(nr, ny), 1e-5)
            nr, ny = nr / ln, ny / ln
            for i in range(segments + 1):
                ang = (i / segments) * 2.0 * np.pi
                ca, sa = np.cos(ang), np.sin(ang)
                all_p.append((center[0] + r * ca, center[1] + y, center[2] + r * sa))
                all_n.append((nr * ca, ny, nr * sa))
                all_uv.append(((i / segments) * uv_scale, (j / max(1, n_pts - 1)) * uv_scale))
        for j in range(n_pts - 1):
            for i in range(segments):
                a = j * (segments + 1) + i
                b = a + 1
                c = a + (segments + 1) + 1
                d = a + (segments + 1)
                all_i.extend([a, b, c, a, c, d])
        return self.add_raw(
            np.array(all_p, dtype=np.float32),
            np.array(all_n, dtype=np.float32),
            np.array(all_uv, dtype=np.float32),
            np.array(all_i, dtype=np.uint32),
        )


class GLBDocument:
    """Packs multiple MeshBuilders and PBR material definitions into a single .glb binary."""

    def __init__(self, name: str):
        self.name = name
        self.materials: Dict[str, dict] = {}
        self.nodes: List[dict] = []
        self.meshes: List[List[MeshBuilder]] = []

    def add_material(
        self,
        name: str,
        base_color: Tuple[float, float, float, float] = (0.8, 0.8, 0.8, 1.0),
        metallic: float = 0.0,
        roughness: float = 0.7,
        emissive: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        double_sided: bool = False,
        alpha_mode: str = "OPAQUE",
        texture_set: Optional[str] = None,
    ) -> None:
        self.materials[name] = {
            "baseColorFactor": list(base_color),
            "metallicFactor": metallic,
            "roughnessFactor": roughness,
            "emissiveFactor": list(emissive),
            "doubleSided": double_sided,
            "alphaMode": alpha_mode,
            "textureSet": texture_set,
        }

    def add_mesh_node(
        self,
        name: str,
        primitives: List[MeshBuilder],
        translation: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> int:
        mesh_idx = len(self.meshes)
        self.meshes.append(primitives)
        node_idx = len(self.nodes)
        self.nodes.append(
            {
                "name": name,
                "mesh": mesh_idx,
                "translation": list(translation),
            }
        )
        return node_idx

    def save(self, out_path: str) -> dict:
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        bin_chunks: List[bytes] = []
        bin_len = 0
        buffer_views: List[dict] = []
        accessors: List[dict] = []

        def push_buffer(data: bytes, target: Optional[int] = None) -> int:
            nonlocal bin_len
            padded = _pad4(data)
            bv_idx = len(buffer_views)
            bv = {"buffer": 0, "byteOffset": bin_len, "byteLength": len(data)}
            if target is not None:
                bv["target"] = target
            buffer_views.append(bv)
            bin_chunks.append(padded)
            bin_len += len(padded)
            return bv_idx

        # Materials
        mat_names = list(self.materials.keys())
        mat_index_map = {n: i for i, n in enumerate(mat_names)}
        gltf_materials = []
        for n in mat_names:
            m = self.materials[n]
            mat_dict: dict = {
                "name": n,
                "pbrMetallicRoughness": {
                    "baseColorFactor": m["baseColorFactor"],
                    "metallicFactor": m["metallicFactor"],
                    "roughnessFactor": m["roughnessFactor"],
                },
                "doubleSided": m["doubleSided"],
                "alphaMode": m["alphaMode"],
            }
            if any(v > 0.0 for v in m["emissiveFactor"]):
                mat_dict["emissiveFactor"] = m["emissiveFactor"]
            if m["textureSet"]:
                mat_dict["extras"] = {"textureSet": m["textureSet"]}
            gltf_materials.append(mat_dict)

        gltf_meshes = []
        total_tris = 0
        total_verts = 0

        for prim_list in self.meshes:
            gltf_prims = []
            for mb in prim_list:
                if mb.vertex_count == 0:
                    continue
                pos = np.concatenate(mb.positions, axis=0).astype(np.float32)
                norm = np.concatenate(mb.normals, axis=0).astype(np.float32)
                uv = np.concatenate(mb.uvs, axis=0).astype(np.float32)
                idx = np.concatenate(mb.indices, axis=0).astype(np.uint32)

                total_verts += len(pos)
                total_tris += len(idx) // 3

                p_min = pos.min(axis=0).tolist()
                p_max = pos.max(axis=0).tolist()

                bv_pos = push_buffer(pos.tobytes(), 34962)
                bv_norm = push_buffer(norm.tobytes(), 34962)
                bv_uv = push_buffer(uv.tobytes(), 34962)
                bv_idx = push_buffer(idx.tobytes(), 34963)

                acc_pos = len(accessors)
                accessors.append(
                    {
                        "bufferView": bv_pos,
                        "componentType": 5126,
                        "count": len(pos),
                        "type": "VEC3",
                        "min": p_min,
                        "max": p_max,
                    }
                )
                acc_norm = len(accessors)
                accessors.append(
                    {
                        "bufferView": bv_norm,
                        "componentType": 5126,
                        "count": len(norm),
                        "type": "VEC3",
                    }
                )
                acc_uv = len(accessors)
                accessors.append(
                    {
                        "bufferView": bv_uv,
                        "componentType": 5126,
                        "count": len(uv),
                        "type": "VEC2",
                    }
                )
                acc_idx = len(accessors)
                accessors.append(
                    {
                        "bufferView": bv_idx,
                        "componentType": 5125,
                        "count": len(idx),
                        "type": "SCALAR",
                    }
                )

                mat_idx = mat_index_map.get(mb.material_name, 0)
                gltf_prims.append(
                    {
                        "attributes": {
                            "POSITION": acc_pos,
                            "NORMAL": acc_norm,
                            "TEXCOORD_0": acc_uv,
                        },
                        "indices": acc_idx,
                        "material": mat_idx,
                    }
                )
            gltf_meshes.append({"primitives": gltf_prims})

        gltf_json = {
            "asset": {"version": "2.0", "generator": "AAA-Escape-AssetForge/1.0"},
            "scene": 0,
            "scenes": [{"nodes": list(range(len(self.nodes)))}],
            "nodes": self.nodes,
            "meshes": gltf_meshes,
            "materials": gltf_materials,
            "accessors": accessors,
            "bufferViews": buffer_views,
            "buffers": [{"byteLength": bin_len}],
        }

        json_bytes = _pad4_space(json.dumps(gltf_json, separators=(",", ":")).encode("utf-8"))
        bin_bytes = b"".join(bin_chunks)
        total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)

        with open(out_path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total_len))
            f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
            f.write(json_bytes)
            f.write(struct.pack("<II", len(bin_bytes), 0x004E4942))
            f.write(bin_bytes)

        return {"triangles": total_tris, "vertices": total_verts, "bytes": total_len}
