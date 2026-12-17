# 初見殺しドリルの図（インラインSVG）。色は currentColor と var(--red) だけ（ダークでも見える）
def _n(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return s.replace("-", "−")

def graph(series, xr, yr, xt, yt, w=340, h=200, xl="x", yl="", marks=(), labels=()):
    """series: [(points, style)] style: 'main'|'sub'|'red'. points は折れ線の点"""
    L, R, T, B = 34, 14, 14, 26
    X = lambda x: L + (x - xr[0]) / (xr[1] - xr[0]) * (w - L - R)
    Y = lambda y: T + (yr[1] - y) / (yr[1] - yr[0]) * (h - T - B)
    o = [f'<svg viewBox="0 0 {w} {h}" width="{w}" style="max-width:100%;font-size:11px" role="img">']
    for x in xt:
        o.append(f'<line x1="{X(x):.1f}" y1="{T}" x2="{X(x):.1f}" y2="{h-B}" stroke="currentColor" stroke-opacity=".12"/>')
        o.append(f'<text x="{X(x):.1f}" y="{h-B+14}" text-anchor="middle" fill="currentColor">{_n(x)}</text>')
    for y in yt:
        o.append(f'<line x1="{L}" y1="{Y(y):.1f}" x2="{w-R}" y2="{Y(y):.1f}" stroke="currentColor" stroke-opacity=".12"/>')
        o.append(f'<text x="{L-4}" y="{Y(y)+4:.1f}" text-anchor="end" fill="currentColor">{_n(y)}</text>')
    x0 = X(0) if xr[0] <= 0 <= xr[1] else L
    y0 = Y(0) if yr[0] <= 0 <= yr[1] else h - B
    o.append(f'<line x1="{L}" y1="{y0:.1f}" x2="{w-R}" y2="{y0:.1f}" stroke="currentColor"/>')
    o.append(f'<line x1="{x0:.1f}" y1="{T}" x2="{x0:.1f}" y2="{h-B}" stroke="currentColor"/>')
    o.append(f'<text x="{w-R}" y="{y0-4:.1f}" text-anchor="end" fill="currentColor">{xl}</text>')
    if yl: o.append(f'<text x="{x0+4:.1f}" y="{T+8}" fill="currentColor">{yl}</text>')
    for pts, sty in series:
        d = " ".join(f"{X(a):.1f},{Y(b):.1f}" for a, b in pts)
        st = {"main": 'stroke="currentColor" stroke-width="2.2"', "sub": 'stroke="currentColor" stroke-opacity=".45" stroke-dasharray="5 4" stroke-width="1.6"',
              "red": 'style="stroke:var(--red)" stroke-width="2.4"'}[sty]
        o.append(f'<polyline points="{d}" fill="none" {st}/>')
    for a, b in marks:
        o.append(f'<circle cx="{X(a):.1f}" cy="{Y(b):.1f}" r="3" style="fill:var(--red)"/>')
    for a, b, t in labels:
        o.append(f'<text x="{X(a):.1f}" y="{Y(b):.1f}" text-anchor="middle" fill="currentColor" font-weight="700">{t}</text>')
    o.append("</svg>")
    return "".join(o)

def grid(rows, cell=30, hl=(), xlab=None, ylab=None, title=""):
    """マス目。rows: 2次元リスト（数字か ''）。hl: 赤でかこむ (行,列) 0始まり。値が 1/0 の2値なら塗る→ 'B' で塗り"""
    nr, nc = len(rows), len(rows[0])
    ox = 28 if ylab else 4; oy = 20 if xlab else 4
    w = ox + nc * cell + 6; h = oy + nr * cell + 6
    o = [f'<svg viewBox="0 0 {w} {h}" width="{w}" style="max-width:100%;font-size:13px" role="img">']
    if xlab:
        for c, t in enumerate(xlab): o.append(f'<text x="{ox+c*cell+cell/2}" y="{oy-6}" text-anchor="middle" fill="currentColor" font-size="11">{t}</text>')
    if ylab:
        for r, t in enumerate(ylab): o.append(f'<text x="{ox-6}" y="{oy+r*cell+cell/2+4}" text-anchor="end" fill="currentColor" font-size="11">{t}</text>')
    for r in range(nr):
        for c in range(nc):
            v = rows[r][c]; x = ox + c * cell; y = oy + r * cell
            fill = 'fill="currentColor" fill-opacity=".8"' if v == "B" else 'fill="none"'
            o.append(f'<rect x="{x}" y="{y}" width="{cell}" height="{cell}" {fill} stroke="currentColor" stroke-opacity=".6"/>')
            if v not in ("B", ""):
                o.append(f'<text x="{x+cell/2}" y="{y+cell/2+5}" text-anchor="middle" fill="currentColor">{_n(v) if not isinstance(v,str) else v}</text>')
    for r, c in hl:
        o.append(f'<rect x="{ox+c*cell+1.5}" y="{oy+r*cell+1.5}" width="{cell-3}" height="{cell-3}" fill="none" style="stroke:var(--red)" stroke-width="3"/>')
    o.append("</svg>")
    return "".join(o)

def row(*svgs, caps=()):
    cells = []
    for i, s in enumerate(svgs):
        cap = f'<div style="text-align:center;font-size:.8rem">{caps[i]}</div>' if i < len(caps) else ""
        cells.append(f'<div style="display:inline-block;vertical-align:top;margin:4px 8px">{s}{cap}</div>')
    return '<div style="text-align:center">' + "".join(cells) + "</div>"

def bars(vals, w=150, h=100, lab="", m=None):
    """ヒストグラム（棒）"""
    n = len(vals); m = m or max(vals); bw = (w - 10) / n
    o = [f'<svg viewBox="0 0 {w} {h+16}" width="{w}" style="max-width:100%;font-size:10px" role="img">']
    for i, v in enumerate(vals):
        bh = v / m * (h - 8)
        o.append(f'<rect x="{5+i*bw+1:.1f}" y="{h-bh:.1f}" width="{bw-2:.1f}" height="{bh:.1f}" fill="currentColor" fill-opacity=".7"/>')
    o.append(f'<line x1="4" y1="{h}" x2="{w-4}" y2="{h}" stroke="currentColor"/>')
    o.append(f'<text x="5" y="{h+12}" fill="currentColor">0</text><text x="{w-5}" y="{h+12}" text-anchor="end" fill="currentColor">255</text>')
    o.append(f'<text x="{w/2}" y="{h+12}" text-anchor="middle" fill="currentColor">{lab}</text>')
    o.append("</svg>")
    return "".join(o)
