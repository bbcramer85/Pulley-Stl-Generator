import { Triangle, Vector3 } from "three";

const MM_PER_INCH = 25.4;

export function solidTriangles(solid) {
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  return trianglesFromMillimeters(vertProperties, triVerts, numProp);
}

export function trianglesFromMillimeters(vertProperties, triVerts, numProp) {
  if (!triVerts.length) throw new Error("The part has no solid geometry.");
  const vertices = [];
  for (let index = 0; index < vertProperties.length; index += numProp) {
    vertices.push([
      vertProperties[index] / MM_PER_INCH,
      vertProperties[index + 1] / MM_PER_INCH,
      vertProperties[index + 2] / MM_PER_INCH,
    ]);
  }
  const triangles = [];
  const start = new Vector3();
  const middle = new Vector3();
  const end = new Vector3();
  const normal = new Vector3();
  for (let index = 0; index < triVerts.length; index += 3) {
    const a = vertices[triVerts[index]];
    const b = vertices[triVerts[index + 1]];
    const c = vertices[triVerts[index + 2]];
    Triangle.getNormal(start.fromArray(a), middle.fromArray(b), end.fromArray(c), normal);
    triangles.push({ a, b, c, normal: normal.toArray() });
  }
  return triangles;
}
