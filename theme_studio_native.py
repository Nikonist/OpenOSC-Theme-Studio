#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OpenOSC Theme Studio v1.0 — native desktop app (no browser)
By Nikonist

Standalone tool to pick and export theme.json for OpenOSC on Zoyi ZT-703S / ZT-706S.
Requires: Python 3.10+ with tkinter (official Windows installer) and Pillow.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

try:
    import tkinter as tk
    from tkinter import ttk, filedialog, messagebox, colorchooser
except ImportError:
    print("tkinter is required. Install the official Python from python.org (Windows includes it).")
    sys.exit(1)

try:
    from PIL import Image, ImageDraw, ImageFont, ImageTk
except ImportError:
    print("Pillow is required:  pip install Pillow")
    sys.exit(1)

def _load_module_dict(name: str, attr: str) -> Any:
    try:
        mod = __import__(name)
        return getattr(mod, attr)
    except Exception:
        pass
    candidates = []
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        candidates.append(Path(sys._MEIPASS) / f"{name}.py")
    candidates.append(Path(__file__).resolve().with_name(f"{name}.py"))
    candidates.append(Path.cwd() / f"{name}.py")
    for pth in candidates:
        try:
            if pth.is_file():
                ns: dict[str, Any] = {}
                exec(pth.read_text(encoding="utf-8"), ns)
                return ns[attr]
        except Exception:
            continue
    return {} if attr == "DEFAULTS" else []

DEFAULTS = _load_module_dict("_defaults_embed", "DEFAULTS")
PACK_THEMES = _load_module_dict("_themes_embed", "PACK_THEMES")

APP_NAME = "OpenOSC Theme Studio"
APP_VERSION = "1.0"
ELS = ["status", "waveform", "measurements", "reading", "unit", "icon", "parameters", "details", "preview"]
MODES = ["scope", "multimeter", "generator"]
PALETTE_KEYS = [
    "background", "foreground", "accent", "grid", "channel1", "channel2",
    "panel", "muted", "generator", "math", "reference", "cursor",
]
PALETTE_LABEL = {
    "background": "Background", "foreground": "Text", "accent": "Accent",
    "grid": "Grid", "channel1": "CH1", "channel2": "CH2", "panel": "Panels",
    "muted": "Muted", "generator": "Generator", "math": "MATH",
    "reference": "Reference", "cursor": "Cursors",
}
STOCK = {
    "background": "#0B1120", "foreground": "#E2E8F0", "accent": "#38BDF8", "grid": "#243449",
    "channel1": "#FACC15", "channel2": "#38BDF8", "panel": "#132034", "muted": "#94A3B8",
    "generator": "#FB923C", "math": "#4ADE80", "reference": "#A78BFA", "cursor": "#E2E8F0",
}
THEME_MAX = 10240
TARGET_W, TARGET_H = 320, 240
PREVIEW_SCALE = 1.75

def is_hex(s: str) -> bool:
    return isinstance(s, str) and len(s) == 7 and s[0] == "#" and all(c in "0123456789abcdefABCDEF" for c in s[1:])

def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)

def elements_for(layout: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    base = DEFAULTS.get(layout) or DEFAULTS.get("cards") or {}
    for m in MODES:
        rows = base.get(m, [])
        out[m] = []
        for e in rows:
            out[m].append({
                "x": int(e.get("x", 0)), "y": int(e.get("y", 0)),
                "width": int(e.get("width", 10)), "height": int(e.get("height", 10)),
                "visible": bool(e.get("visible", True)), "font": int(e.get("font", 12)),
                "z": int(e.get("z", 0)), "color": None, "icon": "",
            })
        while len(out[m]) < 9:
            out[m].append({"x": 0, "y": 0, "width": 10, "height": 10, "visible": False, "font": 12, "z": 0, "color": None, "icon": ""})
    return out

def new_state() -> dict:
    return {
        "model": "zt703s", "screen": "scope", "layout": "cards",
        "colors": dict(STOCK), "elements": elements_for("cards"),
        "theme_name": "Stock dark navy",
    }

_font_cache: dict = {}

def _font(size: int, bold: bool = False):
    size = max(8, int(size))
    key = (size, bold)
    if key in _font_cache:
        return _font_cache[key]
    names = [
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "segoeui.ttf", "arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    f = None
    for name in names:
        try:
            f = ImageFont.truetype(name, size)
            break
        except Exception:
            continue
    if f is None:
        f = ImageFont.load_default()
    _font_cache[key] = f
    return f

def _rgb(h: str):
    return hex_to_rgb(h)

def _text(d, s, x, y, size=12, fill="#E2E8F0", align="left", bold=False):
    f = _font(size, bold=bold)
    fill_rgb = _rgb(fill) if isinstance(fill, str) else fill
    if align == "center":
        bbox = d.textbbox((0, 0), s, font=f)
        d.text((x - (bbox[2] - bbox[0]) // 2, y), s, font=f, fill=fill_rgb)
    elif align == "right":
        bbox = d.textbbox((0, 0), s, font=f)
        d.text((x - (bbox[2] - bbox[0]), y), s, font=f, fill=fill_rgb)
    else:
        d.text((x, y), s, font=f, fill=fill_rgb)

def _tw(d, s, size=12, bold=False) -> int:
    f = _font(size, bold=bold)
    bbox = d.textbbox((0, 0), s, font=f)
    return bbox[2] - bbox[0]

def _rect(d, x, y, w, h, fill=None, outline=None, radius=0):
    if w <= 0 or h <= 0:
        return
    opts = {}
    if fill:
        opts["fill"] = _rgb(fill) if isinstance(fill, str) else fill
    if outline:
        opts["outline"] = _rgb(outline) if isinstance(outline, str) else outline
    if radius > 0:
        try:
            d.rounded_rectangle([x, y, x + w - 1, y + h - 1], radius=radius, **opts)
            return
        except Exception:
            pass
    d.rectangle([x, y, x + w - 1, y + h - 1], **opts)

def _pill(d, x, y, text, bg, fg, pad_x=5, h=14, size=11, bold=True):
    w = _tw(d, text, size, bold) + pad_x * 2
    _rect(d, x, y, w, h, fill=bg, radius=3)
    _text(d, text, x + w // 2, y + max(0, (h - size) // 2 - 1), size, fg, align="center", bold=bold)
    return w

def _draw_scope(d, state, running, softkeys):
    c = state["colors"]
    bg, fg, accent = c["background"], c["foreground"], c["accent"]
    grid, ch1, ch2, panel, muted = c["grid"], c["channel1"], c["channel2"], c["panel"], c["muted"]
    d.rectangle([0, 0, 319, 239], fill=_rgb(bg))
    if running:
        _pill(d, 2, 2, "TRIG'D", "#16A34A", "#FFFFFF")
    else:
        _pill(d, 2, 2, "HOLD", "#DC2626", "#FFFFFF")
    _rect(d, 48, 2, 52, 14, fill=panel, radius=2)
    _text(d, "1.45V", 52, 3, 11, ch1, bold=True)
    _rect(d, 102, 2, 58, 14, fill=panel, radius=2)
    _text(d, "100MS/s", 106, 3, 11, fg)
    _rect(d, 162, 2, 42, 14, fill=panel, radius=2)
    _text(d, "512K", 166, 3, 11, fg)
    _rect(d, 288, 4, 22, 10, outline=fg)
    d.rectangle([290, 6, 304, 12], fill=_rgb("#22C55E"))
    d.rectangle([310, 6, 312, 12], fill=_rgb(fg))
    _text(d, "96%", 275, 3, 11, fg, align="right")
    chips = [(ch1, "1kHz"), (ch1, "Vpp 3.15V"), (ch1, "RMS 2.07V"), (ch1, "Duty 49%")]
    x = 2
    for col, label in chips:
        d.ellipse([x + 2, 20, x + 8, 26], fill=_rgb(col))
        _rect(d, x, 18, _tw(d, label, 11) + 16, 14, fill=panel, radius=2)
        _text(d, label, x + 12, 19, 11, fg)
        x += _tw(d, label, 11) + 20
    plot = [0, 34, 319, 200]
    gc = _rgb(grid)
    for i in range(11):
        xx = round(plot[0] + (plot[2] - plot[0]) * i / 10)
        d.line([(xx, plot[1]), (xx, plot[3])], fill=gc)
    for j in range(9):
        yy = round(plot[1] + (plot[3] - plot[1]) * j / 8)
        d.line([(plot[0], yy), (plot[2], yy)], fill=gc)
    y_hi = plot[1] + 28
    y_lo = plot[3] - 36
    period = 48
    path = []
    prev = None
    for x in range(plot[0] + 8, plot[2] - 4):
        phase = ((x - plot[0] - 8) % period) / period
        yy = y_hi if phase < 0.48 else y_lo
        if prev is not None and yy != prev:
            path.append((x, prev))
        path.append((x, yy))
        prev = yy
    if path:
        d.line(path, fill=_rgb(ch1), width=2)
    # CH2 active — sine wave (second channel)
    mid = (plot[1] + plot[3]) // 2 + 12
    amp2 = (plot[3] - plot[1]) * 0.18
    pts2 = []
    for x in range(plot[0] + 8, plot[2] - 4):
        t = (x - plot[0] - 8) / max(1, plot[2] - plot[0] - 12)
        yy = int(mid - math.sin(t * math.pi * 2 * 3.5) * amp2)
        pts2.append((x, yy))
    if len(pts2) > 1:
        d.line(pts2, fill=_rgb(ch2), width=2)
    # channel badges
    _rect(d, 4, plot[3] - 18, 14, 14, fill=ch1, radius=2)
    _text(d, "1", 11, plot[3] - 17, 11, bg, align="center", bold=True)
    _rect(d, 20, plot[3] - 18, 14, 14, fill=ch2, radius=2)
    _text(d, "2", 27, plot[3] - 17, 11, bg, align="center", bold=True)
    d.polygon([(315, 90), (319, 94), (315, 98)], fill=_rgb(ch1))
    if softkeys:
        keys = [("Scale CH1", "1V 500us", True), ("Position", "CH1 DC x10", False),
                ("Trigger", "CH1 AUTO", False), ("Analyze", "Display", False)]
        for i, (a, b, sel) in enumerate(keys):
            x = 2 + i * 80
            fill = ch1 if sel else panel
            _rect(d, x, 208, 76, 30, fill=fill, radius=3)
            tc = bg if sel else fg
            _text(d, a, x + 4, 210, 11, tc, bold=True)
            _text(d, b, x + 4, 223, 11, tc)

def _draw_meter(d, state, softkeys):
    c = state["colors"]
    bg, fg, accent = c["background"], c["foreground"], c["accent"]
    panel, muted = c["panel"], c["muted"]
    d.rectangle([0, 0, 319, 239], fill=_rgb(bg))
    _pill(d, 2, 2, "LIVE", "#16A34A", "#FFFFFF")
    _text(d, "DC", 4, 22, 22, fg, bold=True)
    _text(d, "COM+V", 48, 28, 12, muted)
    d.line([(200, 6), (204, 10), (200, 14), (204, 18)], fill=_rgb(accent))
    d.line([(200, 6), (200, 18)], fill=_rgb(accent))
    _text(d, "100%", 270, 4, 11, fg, align="right")
    _rect(d, 292, 4, 20, 10, outline=fg)
    d.rectangle([294, 6, 308, 12], fill=_rgb("#22C55E"))
    d.rectangle([312, 6, 314, 12], fill=_rgb(fg))
    _text(d, "V", 300, 28, 22, fg, align="center", bold=True)
    _text(d, "0.0000", 160, 55, 48, fg, align="center", bold=True)
    _text(d, "Range 2.5 V", 8, 118, 12, muted)
    _text(d, "AUTO", 312, 118, 12, accent, align="right", bold=True)
    stats = [("MIN", "-0.0004V"), ("MAX", "0.0000V"), ("AVG", "-0.0002V")]
    for i, (name, val) in enumerate(stats):
        x = 8 + i * 105
        _text(d, name, x, 140, 11, muted)
        _text(d, val, x, 154, 13, fg, bold=True)
    bar_y = 178
    _rect(d, 8, bar_y, 304, 10, fill=panel)
    for i, lab in enumerate(["0", "0.5", "1", "1.5", "2", "2.5"]):
        x = 8 + int(304 * i / 5)
        d.line([(x, bar_y), (x, bar_y + 10)], fill=_rgb(muted))
        _text(d, lab, x, bar_y + 12, 10, muted, align="center")
    d.rectangle([8, bar_y, 12, bar_y + 10], fill=_rgb(accent))
    if softkeys:
        keys = [("V= V~", "V", True), ("Ω", "", False), ("A= A~", "", False), ("mV= mV~", "", False)]
        for i, (a, b, sel) in enumerate(keys):
            x = 2 + i * 80
            if sel:
                _rect(d, x, 208, 76, 30, fill=accent, radius=3)
                _text(d, a, x + 4, 212, 11, bg, bold=True)
                if b:
                    _text(d, b, x + 4, 224, 11, bg)
            else:
                _rect(d, x, 208, 76, 30, fill=panel, outline=c["grid"], radius=3)
                _text(d, a, x + 4, 216, 11, muted)

def _draw_generator(d, state, softkeys):
    c = state["colors"]
    bg, fg, accent = c["background"], c["foreground"], c["accent"]
    panel, muted, gen = c["panel"], c["muted"], c["generator"]
    d.rectangle([0, 0, 319, 239], fill=_rgb(bg))
    _pill(d, 2, 2, "OFF", panel, muted)
    _text(d, "0 fps", 180, 4, 11, muted, align="right")
    _rect(d, 292, 4, 20, 10, outline=fg)
    d.rectangle([294, 6, 304, 12], fill=_rgb("#22C55E"))
    _text(d, "SET FREQUENCY", 12, 28, 13, muted)
    _text(d, "1.00000", 12, 50, 40, fg, bold=True)
    _text(d, "kHz", 220, 70, 22, accent)
    _text(d, "Applied 1 kHz", 12, 110, 13, muted)
    _rect(d, 12, 130, 296, 70, fill=panel, outline=c["grid"], radius=4)
    _text(d, "PREVIEW", 20, 134, 11, gen, bold=True)
    cy, amp = 170, 22
    pts = [(20 + k, int(cy - math.sin(k / 280 * math.pi * 2 * 2) * amp)) for k in range(280)]
    if pts:
        d.line(pts, fill=_rgb(gen), width=2)
    model = "DAC 600-3600" if state["model"] == "zt703s" else "up to 10 MHz"
    _text(d, model, 20, 182, 11, muted)
    if softkeys:
        keys = [("Wave", "Sine", False), ("Frequency", "1kHz", True), ("Params", "Dedicated", False), ("Output", "OFF", False)]
        for i, (a, b, sel) in enumerate(keys):
            x = 2 + i * 80
            _rect(d, x, 208, 76, 30, fill=panel, outline=gen if sel else c["grid"], radius=3)
            _text(d, a, x + 4, 211, 11, gen if sel else muted)
            _text(d, b, x + 4, 224, 11, gen if sel else fg, bold=True)

def _draw_menu(d, state):
    c = state["colors"]
    bg, fg, accent, panel, muted, grid = c["background"], c["foreground"], c["accent"], c["panel"], c["muted"], c["grid"]
    d.rectangle([0, 0, 319, 239], fill=_rgb(bg))
    _pill(d, 2, 2, "RUN", "#16A34A", "#FFFFFF")
    _rect(d, 8, 24, 304, 176, fill=panel, outline=grid, radius=4)
    _text(d, "CHANNEL", 19, 31, 14, accent, bold=True)
    _text(d, "1/2", 300, 32, 12, muted, align="right")
    rows = [("Channel", "CH1"), ("Enabled", None), ("Coupling", "DC"), ("Probe", "10:1"), ("Scale / div", "2V")]
    for k, (name, val) in enumerate(rows):
        y = 52 + k * 28
        if k == 0:
            _rect(d, 14, y, 292, 26, fill=grid, outline=accent, radius=3)
        _text(d, name, 24, y + 6, 14, fg)
        if val:
            _text(d, val, 296, y + 6, 14, accent if k == 0 else fg, align="right")
        else:
            _rect(d, 262, y + 5, 34, 17, fill=accent, radius=8)
            d.ellipse([280, y + 7, 292, y + 19], fill=_rgb(fg))
    for i in range(4):
        _rect(d, 2 + 80 * i, 208, 76, 30, fill=panel, outline=grid, radius=2)
        if i == 3:
            _text(d, "Back", 40, 216, 12, fg, align="center")

def render_preview(state: dict, running: bool = True, softkeys: bool = True) -> Image.Image:
    img = Image.new("RGB", (TARGET_W, TARGET_H), _rgb(state["colors"]["background"]))
    d = ImageDraw.Draw(img)
    screen = state["screen"]
    if screen == "scope":
        _draw_scope(d, state, running, softkeys)
    elif screen == "generator":
        _draw_generator(d, state, softkeys)
    elif screen == "menu":
        _draw_menu(d, state)
    else:
        _draw_meter(d, state, softkeys)
    return img

def theme_object(state: dict) -> dict:
    o: dict[str, Any] = {
        "schema": 1, "palette_revision": 1, "layout": state["layout"],
        "colors": {k: state["colors"][k].upper() for k in PALETTE_KEYS},
    }
    for m in MODES:
        o[m] = [{"id": ELS[i]} for i in range(9)]
    return o

def theme_json_text(state: dict) -> str:
    return json.dumps(theme_object(state), indent=2) + "\n"

def import_theme(data: dict, state: dict) -> dict:
    n = new_state()
    n["model"] = state.get("model", "zt703s")
    n["screen"] = state.get("screen", "scope")
    cols = data.get("colors") or {}
    for k in PALETTE_KEYS:
        v = cols.get(k)
        if isinstance(v, str) and is_hex(v):
            n["colors"][k] = v.upper()
    n["theme_name"] = "Custom"
    return n

class ThemeStudioApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title(f"{APP_NAME} v{APP_VERSION}")
        self.configure(bg="#0e1116")
        self.minsize(1080, 640)
        sw, sh = self.winfo_screenwidth(), self.winfo_screenheight()
        w, h = min(1220, sw - 40), min(760, sh - 100)
        x = max(0, (sw - w) // 2)
        y = max(20, min(40, (sh - h) // 6))
        self.geometry(f"{w}x{h}+{x}+{y}")
        self.state = new_state()
        self._photo = None
        self._softkeys = tk.BooleanVar(value=True)
        self._running = tk.BooleanVar(value=True)
        self._building = False
        self._theme_btns = []
        self._build_style()
        self._build_ui()
        if PACK_THEMES:
            self._apply_pack_theme(0)
        else:
            self._refresh_all()

    def _build_style(self):
        style = ttk.Style(self)
        try:
            style.theme_use("clam")
        except Exception:
            pass
        style.configure("TFrame", background="#0e1116")
        style.configure("TLabel", background="#0e1116", foreground="#e6ebf2")
        style.configure("TScrollbar", background="#1c232e", troughcolor="#0e1116")

    def _btn(self, parent, text, cmd, primary=False):
        bg = "#0ea5e9" if primary else "#1c232e"
        active = "#38bdf8" if primary else "#2a3441"
        return tk.Button(
            parent, text=text, command=cmd, bg=bg, fg="#ffffff",
            activebackground=active, activeforeground="#ffffff",
            relief=tk.FLAT, bd=0, padx=12, pady=6, cursor="hand2", font=("Segoe UI", 9),
        )

    def _build_ui(self):
        top = tk.Frame(self, bg="#151a22", height=50)
        top.pack(fill=tk.X)
        top.pack_propagate(False)
        tk.Label(top, text="OpenOSC ", bg="#151a22", fg="#e6ebf2", font=("Segoe UI", 12, "bold")).pack(side=tk.LEFT, padx=(14, 0))
        tk.Label(top, text="Theme Studio", bg="#151a22", fg="#38bdf8", font=("Segoe UI", 12, "bold")).pack(side=tk.LEFT)
        self.screen_var = tk.StringVar(value="scope")
        sf = tk.Frame(top, bg="#151a22")
        sf.pack(side=tk.LEFT, padx=6)
        for val, lab in (("scope", "Oscilloscope"), ("multimeter", "Multimeter"), ("generator", "Generator"), ("menu", "Menu")):
            tk.Radiobutton(
                sf, text=lab, variable=self.screen_var, value=val, command=self._on_screen,
                bg="#151a22", fg="#e6ebf2", selectcolor="#1c232e", activebackground="#151a22",
                activeforeground="#38bdf8", font=("Segoe UI", 9),
            ).pack(side=tk.LEFT, padx=2)
        self._btn(top, "About", self._on_about).pack(side=tk.RIGHT, padx=(0, 12), pady=9)
        self._btn(top, "Open…", self._on_open).pack(side=tk.RIGHT, padx=4, pady=9)
        self._btn(top, "Export theme.json", self._on_export, primary=True).pack(side=tk.RIGHT, padx=4, pady=9)

        body = tk.Frame(self, bg="#0e1116")
        body.pack(fill=tk.BOTH, expand=True)
        left = tk.Frame(body, bg="#0e1116")
        left.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=14, pady=12)
        tk.Label(left, text="DEVICE PREVIEW  ·  320×240", bg="#0e1116", fg="#8d9bb0", font=("Segoe UI", 9, "bold")).pack(anchor=tk.W, pady=(0, 6))
        bezel_outer = tk.Frame(left, bg="#2b313b", padx=2, pady=2)
        bezel_outer.pack(pady=4)
        bezel = tk.Frame(bezel_outer, bg="#171b22", padx=16, pady=12)
        bezel.pack()
        lab_row = tk.Frame(bezel, bg="#171b22")
        lab_row.pack(fill=tk.X, pady=(0, 6))
        tk.Label(lab_row, text="HANDHELD OSCILLOSCOPE · DMM", bg="#171b22", fg="#9aa5b5", font=("Segoe UI", 8, "bold")).pack(side=tk.LEFT)
        tk.Label(lab_row, text="ZT-703S / ZT-706S", bg="#171b22", fg="#d6dde8", font=("Segoe UI", 10, "bold")).pack(side=tk.RIGHT)
        screen_bezel = tk.Frame(bezel, bg="#05070a", padx=6, pady=6)
        screen_bezel.pack()
        self.preview_label = tk.Label(screen_bezel, bg="#000000", bd=0)
        self.preview_label.pack()
        keys = tk.Frame(bezel, bg="#171b22")
        keys.pack(pady=(8, 0))
        for lab in ("F1", "F2", "F3", "F4"):
            tk.Label(keys, text=lab, bg="#323a46", fg="#7f8c9f", width=6, font=("Segoe UI", 8), pady=2).pack(side=tk.LEFT, padx=3)
        opts = tk.Frame(left, bg="#0e1116")
        opts.pack(pady=8)
        tk.Checkbutton(opts, text="Soft-key cards", variable=self._softkeys, command=self._redraw,
                       bg="#0e1116", fg="#8d9bb0", selectcolor="#1c232e", activebackground="#0e1116", font=("Segoe UI", 9)).pack(side=tk.LEFT, padx=8)
        tk.Checkbutton(opts, text="Scope running (TRIG'D)", variable=self._running, command=self._redraw,
                       bg="#0e1116", fg="#8d9bb0", selectcolor="#1c232e", activebackground="#0e1116", font=("Segoe UI", 9)).pack(side=tk.LEFT, padx=8)
        self.status = tk.StringVar(value="Ready")
        tk.Label(left, textvariable=self.status, bg="#0e1116", fg="#8d9bb0", font=("Segoe UI", 9)).pack(anchor=tk.W)
        tk.Label(left, text="By Nikonist", bg="#0e1116", fg="#ffffff", font=("Segoe UI", 8)).pack(anchor=tk.W, pady=(2, 0))

        right = tk.Frame(body, bg="#151a22", width=460)
        right.pack(side=tk.RIGHT, fill=tk.Y)
        right.pack_propagate(False)
        tk.Label(right, text="THEME PACK", bg="#151a22", fg="#38bdf8", font=("Segoe UI", 10, "bold")).pack(anchor=tk.W, padx=14, pady=(12, 2))
        tk.Label(right, text="Click a theme to apply it. Fine-tune colours below.",
                 bg="#151a22", fg="#8d9bb0", font=("Segoe UI", 9)).pack(anchor=tk.W, padx=14, pady=(0, 6))
        canvas = tk.Canvas(right, bg="#151a22", highlightthickness=0, height=320)
        scroll = ttk.Scrollbar(right, orient=tk.VERTICAL, command=canvas.yview)
        canvas.configure(yscrollcommand=scroll.set)
        scroll.pack(side=tk.RIGHT, fill=tk.Y)
        canvas.pack(side=tk.TOP, fill=tk.BOTH, expand=True, padx=(10, 0))
        self.themes_frame = tk.Frame(canvas, bg="#151a22")
        win = canvas.create_window((0, 0), window=self.themes_frame, anchor=tk.NW)
        def _on_frame_configure(_e=None):
            canvas.configure(scrollregion=canvas.bbox("all"))
        def _on_canvas_configure(e):
            canvas.itemconfigure(win, width=e.width)
        self.themes_frame.bind("<Configure>", _on_frame_configure)
        canvas.bind("<Configure>", _on_canvas_configure)
        def _wheel(e):
            canvas.yview_scroll(int(-1 * (e.delta / 120)), "units")
        canvas.bind_all("<MouseWheel>", _wheel)
        self._build_theme_grid()
        tk.Label(right, text="COLOURS", bg="#151a22", fg="#38bdf8", font=("Segoe UI", 10, "bold")).pack(anchor=tk.W, padx=14, pady=(8, 4))
        cols_wrap = tk.Frame(right, bg="#151a22")
        cols_wrap.pack(fill=tk.X, padx=12, pady=(0, 10))
        self.color_vars = {}
        self.color_swatches = {}
        for idx, key in enumerate(PALETTE_KEYS):
            r, c = divmod(idx, 2)
            cell = tk.Frame(cols_wrap, bg="#151a22")
            cell.grid(row=r, column=c, sticky=tk.W, padx=4, pady=2)
            tk.Label(cell, text=PALETTE_LABEL[key], bg="#151a22", fg="#8d9bb0", width=10, anchor=tk.W, font=("Segoe UI", 8)).pack(side=tk.LEFT)
            var = tk.StringVar(value=STOCK[key])
            self.color_vars[key] = var
            sw = tk.Label(cell, width=2, bg=STOCK[key], relief=tk.FLAT, cursor="hand2")
            sw.pack(side=tk.LEFT, padx=2)
            sw.bind("<Button-1>", lambda e, k=key: self._pick_color(k))
            self.color_swatches[key] = sw
            ent = tk.Entry(cell, textvariable=var, width=8, bg="#0e1116", fg="#e6ebf2", insertbackground="#e6ebf2", relief=tk.FLAT, font=("Consolas", 8))
            ent.pack(side=tk.LEFT)
            ent.bind("<Return>", lambda e, k=key: self._on_color_entry(k))
            ent.bind("<FocusOut>", lambda e, k=key: self._on_color_entry(k))

    def _build_theme_grid(self):
        for w in self.themes_frame.winfo_children():
            w.destroy()
        self._theme_btns.clear()
        themes = PACK_THEMES or [{"name": "Stock dark navy", "colors": dict(STOCK)}]
        cols = 2
        for i, th in enumerate(themes):
            r, c = divmod(i, cols)
            colors = th["colors"]
            fr = tk.Frame(self.themes_frame, bg="#0e1116", padx=6, pady=6, cursor="hand2",
                          highlightthickness=1, highlightbackground="#2a3441")
            fr.grid(row=r, column=c, sticky="nsew", padx=4, pady=4)
            self.themes_frame.grid_columnconfigure(c, weight=1)
            strip = tk.Frame(fr, bg="#0e1116")
            strip.pack(fill=tk.X)
            for k in ("background", "channel1", "channel2", "accent", "panel", "foreground"):
                tk.Label(strip, width=2, bg=colors.get(k, "#333"), bd=0).pack(side=tk.LEFT, padx=0)
            name = th.get("name", f"Theme {i + 1}")
            tk.Label(fr, text=name, bg="#0e1116", fg="#e6ebf2", font=("Segoe UI", 9), anchor=tk.W).pack(fill=tk.X, pady=(4, 0))
            def bind_all(widget, idx=i):
                widget.bind("<Button-1>", lambda e, n=idx: self._apply_pack_theme(n))
                for ch in widget.winfo_children():
                    bind_all(ch, idx)
            bind_all(fr)
            self._theme_btns.append(fr)

    def _apply_pack_theme(self, index: int):
        if not PACK_THEMES or index < 0 or index >= len(PACK_THEMES):
            return
        th = PACK_THEMES[index]
        self.state["colors"] = {k: th["colors"].get(k, STOCK[k]).upper() for k in PALETTE_KEYS}
        self.state["theme_name"] = th.get("name", "Theme")
        for i, fr in enumerate(self._theme_btns):
            fr.configure(highlightbackground="#38bdf8" if i == index else "#2a3441",
                         highlightthickness=2 if i == index else 1)
        self._refresh_all()
        self.status.set(f"Theme: {self.state['theme_name']}")

    def _refresh_all(self):
        self._building = True
        try:
            for k, var in self.color_vars.items():
                var.set(self.state["colors"][k])
                self.color_swatches[k].configure(bg=self.state["colors"][k])
            self.screen_var.set(self.state["screen"])
            self._redraw()
        finally:
            self._building = False

    def _redraw(self):
        img = render_preview(self.state, running=self._running.get(), softkeys=self._softkeys.get())
        scale = PREVIEW_SCALE
        show = img.resize((int(TARGET_W * scale), int(TARGET_H * scale)), Image.Resampling.NEAREST)
        self._photo = ImageTk.PhotoImage(show)
        self.preview_label.configure(image=self._photo)
        self.status.set(f"{self.state.get('theme_name', 'Custom')}  ·  {self.state['screen']}")

    def _on_screen(self):
        self.state["screen"] = self.screen_var.get()
        self._redraw()

    def _pick_color(self, key: str):
        cur = self.state["colors"].get(key, "#FFFFFF")
        rgb, hx = colorchooser.askcolor(color=cur, title=PALETTE_LABEL.get(key, key))
        if hx:
            self.state["colors"][key] = hx.upper()
            self.state["theme_name"] = "Custom"
            self.color_vars[key].set(hx.upper())
            self.color_swatches[key].configure(bg=hx)
            self._redraw()

    def _on_color_entry(self, key: str):
        if self._building:
            return
        v = self.color_vars[key].get().strip()
        if is_hex(v):
            self.state["colors"][key] = v.upper()
            self.state["theme_name"] = "Custom"
            self.color_swatches[key].configure(bg=v)
            self._redraw()

    def _on_export(self):
        text = theme_json_text(self.state)
        path = filedialog.asksaveasfilename(
            title="Save theme.json", defaultextension=".json", initialfile="theme.json",
            filetypes=[("JSON", "*.json"), ("All files", "*.*")],
        )
        if not path:
            return
        try:
            Path(path).write_text(text, encoding="utf-8")
            self.status.set(f"Saved {path}")
            messagebox.showinfo("Saved", f"Saved:\n{path}\n\nCopy to openosc\\UI\\theme.json on the device,\nthen Reload theme JSON.")
        except Exception as ex:
            messagebox.showerror("Save failed", str(ex))

    def _on_open(self):
        path = filedialog.askopenfilename(title="Open theme.json", filetypes=[("JSON", "*.json"), ("All files", "*.*")])
        if not path:
            return
        try:
            data = json.loads(Path(path).read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                raise ValueError("Not a JSON object")
            self.state = import_theme(data, self.state)
            self._refresh_all()
            self.status.set(f"Loaded {path}")
        except Exception as ex:
            messagebox.showerror("Open failed", str(ex))

    def _on_about(self):
        n = len(PACK_THEMES) if PACK_THEMES else 0
        messagebox.showinfo("About", f"{APP_NAME} v{APP_VERSION}\nBy Nikonist\n\nNative desktop app (no browser) for OpenOSC themes\non ZT-703S / ZT-706S.\n\nIncludes {n} ready-made themes from the Theme Pack.\nPick a theme, tweak colours if you like, export theme.json.")

def main():
    app = ThemeStudioApp()
    app.mainloop()

if __name__ == "__main__":
    main()
