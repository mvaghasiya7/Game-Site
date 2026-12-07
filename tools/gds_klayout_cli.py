#!/usr/bin/env python3
"""
tools/gds_klayout_cli.py
========================
Optional local reference verification and OASIS/GDSII conversion companion tool
powered by KLayout (`klayout.db`) and `gdstk`.

Allows:
1. Converting `pd-gds-layout/v1` JSON <-> `.gds` and `.oas` (OASIS) using KLayout.
2. Reading `.gds` files exported from PD Playground's browser binary GDSII encoder
   inside KLayout (`klayout.db.Layout.read`) to independently validate coordinates,
   layer/datatype pairs, cell hierarchy, polygon union area, DRC spacing/width, and transforms.

Browser interactivity NEVER requires this CLI to run.
"""

import argparse
import json
import sys
from pathlib import Path

try:
    import klayout.db as db
except ImportError as exc:
    sys.stderr.write(f"klayout.db is not installed: {exc}\n")
    sys.exit(2)


def _layer_tuple(shape):
    return (int(shape.get("gdsLayer", 0)), int(shape.get("datatype", 0)))


def json_to_klayout(layout_json):
    ly = db.Layout()
    units = layout_json.get("units", {})
    dbu_in_meters = float(units.get("dbuInMeters", 1e-9))
    dbu_um = dbu_in_meters / 1e-6  # KLayout dbu is in micrometers (0.001 = 1 nm)
    ly.dbu = dbu_um

    cell_map = {}
    for cell_name in layout_json.get("cells", {}):
        cell_map[cell_name] = ly.create_cell(cell_name)

    for cell_name, cell_data in layout_json.get("cells", {}).items():
        kl_cell = cell_map[cell_name]
        for s in cell_data.get("shapes", []):
            layer_idx = ly.layer(*_layer_tuple(s))
            stype = s.get("type")
            if stype == "rect":
                box = db.Box(int(s["x1"]), int(s["y1"]), int(s["x2"]), int(s["y2"]))
                kl_cell.shapes(layer_idx).insert(box)
            elif stype == "polygon":
                pts = [db.Point(int(p["x"]), int(p["y"])) for p in s.get("points", [])]
                kl_cell.shapes(layer_idx).insert(db.Polygon(pts))
            elif stype == "path":
                pts = [db.Point(int(p["x"]), int(p["y"])) for p in s.get("points", [])]
                pt_type = int(s.get("pathType", 0))
                ext = int(s["width"] // 2) if pt_type in (1, 2) else 0
                kl_path = db.Path(pts, int(s["width"]), ext, ext, pt_type == 1)
                kl_cell.shapes(layer_idx).insert(kl_path)

        for t in cell_data.get("texts", []):
            layer_idx = ly.layer(int(t.get("gdsLayer", 0)), int(t.get("datatype", 20)))
            txt = db.Text(str(t.get("text", "PIN")), db.Trans(int(t["x"]), int(t["y"])))
            kl_cell.shapes(layer_idx).insert(txt)

        for inst in cell_data.get("instances", []):
            target = cell_map[inst["cellName"]]
            angle_deg = float(inst.get("angle", 0))
            reflect_x = bool(inst.get("reflectX", False))
            mag = float(inst.get("mag", 1.0))
            x = int(inst.get("x", 0))
            y = int(inst.get("y", 0))
            trans = db.ICplxTrans(mag, angle_deg, reflect_x, db.Vector(x, y))
            if inst.get("type") == "aref":
                cols = int(inst.get("cols", 1))
                rows = int(inst.get("rows", 1))
                a_vec = db.Vector(int(inst.get("colStepX", 0)), int(inst.get("colStepY", 0)))
                b_vec = db.Vector(int(inst.get("rowStepX", 0)), int(inst.get("rowStepY", 0)))
                kl_cell.insert(db.CellInstArray(target.cell_index(), trans, a_vec, b_vec, cols, rows))
            else:
                kl_cell.insert(db.CellInstArray(target.cell_index(), trans))

    return ly


def inspect_layout_metrics(ly, top_cell_name=None):
    top = ly.cell(top_cell_name) if top_cell_name else ly.top_cell()
    if top is None:
        raise ValueError("Layout has no top cell.")

    top_idx = top.cell_index()
    layers_summary = {}
    for layer_info in ly.layer_infos():
        li = ly.layer(layer_info)
        reg = db.Region(top.begin_shapes_rec(li))
        raw_area = 0
        for si in top.begin_shapes_rec(li):
            sh = si.shape()
            if sh.is_polygon() or sh.is_box() or sh.is_path():
                raw_area += sh.polygon.transformed(si.trans()).area()
        union_area = reg.area()
        key = f"{layer_info.layer}/{layer_info.datatype}"
        layers_summary[key] = {
            "layer": layer_info.layer,
            "datatype": layer_info.datatype,
            "shapeCount": reg.count(),
            "rawAreaDbu2": int(raw_area),
            "unionAreaDbu2": int(union_area),
            "m1WidthViolationsUnder120": reg.width_check(120).count() if layer_info.layer == 30 and layer_info.datatype == 0 else None,
            "m1SpaceViolationsUnder140": reg.space_check(140).count() if layer_info.layer == 30 and layer_info.datatype == 0 else None,
        }

    bbox = top.bbox()
    return {
        "topCell": top.name,
        "dbuUm": ly.dbu,
        "cellCount": ly.cells(),
        "cells": [c.name for c in ly.each_cell()],
        "bboxDbu": {"x1": bbox.left, "y1": bbox.bottom, "x2": bbox.right, "y2": bbox.top},
        "layers": layers_summary,
    }


def main():
    parser = argparse.ArgumentParser(description="PD Playground KLayout GDSII/OASIS verification CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_exp = sub.add_parser("convert", help="Convert layout JSON to .gds or .oas via KLayout")
    p_exp.add_argument("input_json", help="Input pd-gds-layout JSON file")
    p_exp.add_argument("output_layout", help="Output .gds or .oas file")

    p_ins = sub.add_parser("inspect", help="Read .gds or .oas in KLayout and emit independent JSON metrics")
    p_ins.add_argument("input_layout", help="Input .gds or .oas file")
    p_ins.add_argument("--top-cell", default=None)

    args = parser.parse_args()
    if args.cmd == "convert":
        data = json.loads(Path(args.input_json).read_text(encoding="utf-8"))
        ly = json_to_klayout(data)
        ly.write(args.output_layout)
        metrics = inspect_layout_metrics(ly, data.get("topCell"))
        print(json.dumps({"ok": True, "output": args.output_layout, "metrics": metrics}, indent=2))
    elif args.cmd == "inspect":
        ly = db.Layout()
        ly.read(args.input_layout)
        metrics = inspect_layout_metrics(ly, args.top_cell)
        print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
