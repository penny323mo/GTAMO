import { MeshStandardMaterial, type BufferGeometry } from 'three'

/** Hold GPU resources only while at least one live instance is using the design. */
type Shared = { geometry: BufferGeometry, material: MeshStandardMaterial, references: number }
const pool = new Map<string, Shared>()

export function acquire(key: string, makeGeometry: () => BufferGeometry, makeMaterial: () => MeshStandardMaterial) {
  let resource = pool.get(key)
  if (!resource) {
    resource = { geometry: makeGeometry(), material: makeMaterial(), references: 0 }
    pool.set(key, resource)
  }
  resource.references++
  const held = resource
  let released = false
  return {
    geometry: held.geometry,
    material: held.material,
    release() {
      if (released) return
      released = true
      if (--held.references) return
      pool.delete(key)
      held.geometry.dispose()
      held.material.dispose()
    }
  }
}
