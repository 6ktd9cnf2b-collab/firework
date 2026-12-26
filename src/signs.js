import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Painted aluminium wayfinding boards, with a reflective arrow and trim.
function face(label, district, left) {
  const panel = document.createElement('canvas');
  panel.width = 512;
  panel.height = 192;
  const g = panel.getContext('2d');
  g.fillStyle = '#0a414b';
  g.fillRect(0, 0, 512, 192);
  g.strokeStyle = '#e0eadf';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 176);
  const start = left ? 152 : 32;
  g.fillStyle = '#ffcb68';
  g.font = 'bold 33px Arial, sans-serif';
  g.fillText(district, start, 63, 324);
  g.fillStyle = '#faffff';
  g.font = 'bold 75px Arial, sans-serif';
  g.fillText(label, start - 2, 145, 320);
  g.translate(left ? 79 : 433, 96);
  if (left) g.scale(-1, 1);
  g.strokeStyle = '#ffcb68';
  g.lineWidth = 19;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-44, 0);
  g.lineTo(42, 0);
  g.moveTo(-3, -45);
  g.lineTo(42, 0);
  g.lineTo(-3, 45);
  g.stroke();
  const map = new T.CanvasTexture(panel);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughness: .36, emissive: 0xffffff,
    emissiveMap: map, emissiveIntensity: .19 });
}

export function createSigns(scene) {
  const frame = mergeGeometries([
    new T.BoxGeometry(.32, .09, .32).translate(0, .045, 0),
    new T.CylinderGeometry(.052, .065, 2.33, 12).translate(0, 1.165, 0),
    new T.BoxGeometry(1.7, .66, .07).translate(0, 2.07, .096),
    ...[1.86, 2.27].map(y => new T.BoxGeometry(1.43, .051, .09).translate(0, y, .024)),
  ]);
  const steel = new T.MeshStandardMaterial({ color: 0x8795a7, metalness: .48, roughness: .4 });
  const board = new T.PlaneGeometry(1.67, .63).translate(0, 2.07, .133);
  return [
    [14, 1.6, 'Fähre', 'ANLEGER 08', false],
    [-6.5, 1.2, 'Pier 07', 'OSTKAI', false],
    [-20.7, 1.35, 'Marina', 'WESTKAI', true],
  ].map(([x, z, title, district, left]) => {
    const root = new T.Group();
    root.position.set(x, 0, z);
    root.add(new T.Mesh(frame, steel), new T.Mesh(board, face(title, district, left)));
    scene.add(root);
    return { kind: 'sign', root };
  });
}
