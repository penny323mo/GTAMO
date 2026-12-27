"""Recheck Zone B areas and candidate camera locations using the published ODbL data."""
import json
from math import atan2, cos, degrees, sin
from pathlib import Path
import sys

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools/gis'))
from pack import C, S, unproject


def verify():
    text = (ROOT / 'public/GEODATA.txt').read_text(encoding='utf-8')
    public = json.loads(text.split('--- ODbL supplement / JSON ---\n')[1])
    ways = public['zoneB']['ways']
    site = Polygon(next(w['points'] for w in ways if w['id'] == 192180024))
    lots = {w['id']: Polygon(w['points']) for w in ways if w['tags'].get('amenity') == 'parking'}
    all_lots = unary_union(list(lots.values()))
    rings = [Polygon(points) for points in public['reclaimedContours']]
    cover = unary_union(rings)
    if not all(p.is_valid and site.covers(p) for p in [*lots.values(), *rings]):
        raise ValueError('Invalid or misplaced polygon')
    if abs(sum(p.area for p in lots.values()) - all_lots.area) > 1e-6:
        raise ValueError('Overlapping parking parcels')
    if all_lots.intersection(cover).area > 1e-6:
        raise ValueError('Parking and grass overlap')
    print(f'Parcel {site.area:.2f} m2, parking {all_lots.area:.2f} m2 ({100 * all_lots.area / site.area:.2f}%)')
    print(f'{len(rings)} clipped cover rings, {cover.area:.2f} m2')
    for key, shape in lots.items():
        lon, lat = unproject(*shape.centroid.coords[0])
        print(f'way {key}: {shape.area:.2f} m2, centroid {lat:.7f} N {lon:.7f} E')
    # The game looks toward (sin yaw, cos yaw) in its rotated XZ frame.
    for x, z, yaw, expected in [(-516, 432, .785, 1265047722),
                                 (-636, 480, -1.06, 1265047722),
                                 (-900, 528, -1.31, 738913775)]:
        if not lots[expected].contains(Point(x, z)):
            raise ValueError('Review route after parking map changes')
        lon, lat = unproject(x, z)
        bearing = degrees(atan2(C * sin(yaw) + S * cos(yaw), S * sin(yaw) - C * cos(yaw))) % 360
        print(f'({x},{z}): {lat:.7f} N {lon:.7f} E, grid bearing {bearing:.2f} deg, way {expected}')


if __name__ == '__main__':
    verify()
