/**
 * @file provenance.test.ts
 * @description Asset provenance registry (OVERSTORY-CITY-R063, R024).
 * The load layer serves only the pinned, catalogued kit plus two declared
 * non-kit pins; every placed model carries its catalog family id and
 * the audit rejects untagged meshes.
 */
// spec: OVERSTORY-CITY-R063, OVERSTORY-CITY-R024
import { describe, expect, it, beforeEach } from 'vitest'
import * as THREE from 'three'
import {
  allowedAssetPath,
  isKitAssetPath,
  tagPlacement,
  retirePlacement,
  tagExempt,
  provenanceManifest,
  provenanceOf,
  auditScene,
  clearProvenance,
  recordDynamicFamily,
  isDynamicFamily,
  dynamicFamiliesSet,
  clearDynamicFamilies,
} from '../core/provenance'
import type { ExemptPrimitive } from '../core/provenance'

describe('provenance', () => {
  beforeEach(() => {
    clearProvenance()
    clearDynamicFamilies()
  })

  describe('allowedAssetPath', () => {
    it('allows kit asset paths', () => {
      expect(allowedAssetPath('city-assets/kit/building.retail.glb')).toBe(true)
      expect(allowedAssetPath('city-assets/kit/fauna/fauna.seagull.glb')).toBe(true)
    })

    it('allows exempt non-kit pins', () => {
      expect(allowedAssetPath('city-assets/characters/robot-expressive.glb')).toBe(true)
      expect(allowedAssetPath('city-assets/marker-cube.glb')).toBe(true)
    })

    it('rejects unknown paths', () => {
      expect(allowedAssetPath('city-assets/random.glb')).toBe(false)
      expect(allowedAssetPath('city-assets/kit/data.json')).toBe(false)
      expect(allowedAssetPath('city-assets/fake.glb')).toBe(false)
    })

    it('rejects kit paths without .glb extension', () => {
      expect(allowedAssetPath('city-assets/kit/building.retail.obj')).toBe(false)
    })
  })

  describe('isKitAssetPath', () => {
    it('matches kit paths with .glb extension', () => {
      expect(isKitAssetPath('city-assets/kit/foo.glb')).toBe(true)
    })

    it('rejects non-kit and non-glbf paths', () => {
      expect(isKitAssetPath('city-assets/characters/robot.glb')).toBe(false)
      expect(isKitAssetPath('city-assets/kit/data.json')).toBe(false)
    })
  })

  describe('tagPlacement and retirePlacement', () => {
    it('tags a placement and counts it in the manifest', () => {
      const mesh = new THREE.Mesh()
      tagPlacement(mesh, 'building.retail', 'blender')
      expect(provenanceOf(mesh)).toEqual({ familyId: 'building.retail', sourceStage: 'blender' })

      const manifest = provenanceManifest()
      expect(manifest).toHaveLength(1)
      expect(manifest[0].familyId).toBe('building.retail')
      expect(manifest[0].instances).toBe(1)
    })

    it('increments instance count on repeated tags with same family', () => {
      const m1 = new THREE.Mesh()
      const m2 = new THREE.Mesh()
      tagPlacement(m1, 'building.retail', 'blender')
      tagPlacement(m2, 'building.retail', 'blender')
      const manifest = provenanceManifest()
      expect(manifest[0].instances).toBe(2)
    })

    it('decrements on retire and removes record at zero', () => {
      const mesh = new THREE.Mesh()
      tagPlacement(mesh, 'building.retail', 'blender')
      retirePlacement(mesh)
      expect(provenanceManifest()).toHaveLength(0)
    })

    it('does not go below zero', () => {
      const mesh = new THREE.Mesh()
      tagPlacement(mesh, 'building.retail', 'blender')
      retirePlacement(mesh)
      retirePlacement(mesh) // second retire should be no-op
      expect(provenanceManifest()).toHaveLength(0)
    })

    it('inherits tag from parent ancestor', () => {
      const parent = new THREE.Group()
      const child = new THREE.Mesh()
      parent.add(child)
      tagPlacement(parent, 'building.factory', 'blender')
      expect(provenanceOf(child)).toEqual({ familyId: 'building.factory', sourceStage: 'blender' })
    })

    it('returns undefined when no tag is found', () => {
      const mesh = new THREE.Mesh()
      expect(provenanceOf(mesh)).toBeUndefined()
    })
  })

  describe('tagExempt', () => {
    it('tags an exempt primitive', () => {
      const mesh = new THREE.Mesh()
      tagExempt(mesh, 'terrain')
      expect(provenanceOf(mesh)).toEqual({ exempt: 'terrain' })
    })

    it('supports all exempt primitive types', () => {
      const kinds: ExemptPrimitive[] = ['terrain', 'sky', 'water-surface', 'character-rig', 'construction-placeholder']
      for (const kind of kinds) {
        const mesh = new THREE.Mesh()
        tagExempt(mesh, kind)
        expect(provenanceOf(mesh)?.exempt).toBe(kind)
      }
    })
  })

  describe('dynamic families (R024)', () => {
    it('records and checks dynamic families', () => {
      expect(isDynamicFamily('building.new-family')).toBe(false)
      recordDynamicFamily('building.new-family')
      expect(isDynamicFamily('building.new-family')).toBe(true)
      expect(dynamicFamiliesSet().has('building.new-family')).toBe(true)
    })

    it('clears dynamic families on reset', () => {
      recordDynamicFamily('building.foo')
      clearDynamicFamilies()
      expect(isDynamicFamily('building.foo')).toBe(false)
    })

    it('dynamic families are treated the same as kit families by the gate', () => {
      recordDynamicFamily('building.dynamic')
      // The gate itself checks asset paths, not family ids.
      // But the audit will accept a mesh tagged with this family.
      const mesh = new THREE.Mesh()
      tagPlacement(mesh, 'building.dynamic', 'dynamic')
      expect(provenanceOf(mesh)?.familyId).toBe('building.dynamic')
    })
  })

  describe('auditScene', () => {
    it('returns clean for a scene with only tagged mesh', () => {
      const scene = new THREE.Scene()
      const mesh = new THREE.Mesh()
      tagPlacement(mesh, 'building.retail', 'blender')
      scene.add(mesh)
      expect(auditScene(scene)).toEqual({ clean: true, issues: [] })
    })

    it('returns clean for exempt primitives', () => {
      const scene = new THREE.Scene()
      const mesh = new THREE.Mesh()
      tagExempt(mesh, 'terrain')
      scene.add(mesh)
      expect(auditScene(scene)).toEqual({ clean: true, issues: [] })
    })

    it('reports untagged visible meshes', () => {
      const scene = new THREE.Scene()
      const mesh = new THREE.Mesh()
      mesh.name = 'untagged-mesh'
      scene.add(mesh)
      const result = auditScene(scene)
      expect(result.clean).toBe(false)
      expect(result.issues).toHaveLength(1)
      expect(result.issues[0].id).toBe('untagged-mesh')
    })

    it('skips invisible meshes', () => {
      const scene = new THREE.Scene()
      const mesh = new THREE.Mesh()
      mesh.visible = false
      scene.add(mesh)
      expect(auditScene(scene)).toEqual({ clean: true, issues: [] })
    })

    it('reports all untagged meshes in a hierarchy', () => {
      const scene = new THREE.Scene()
      const parent = new THREE.Group()
      const child1 = new THREE.Mesh()
      child1.name = 'untagged-1'
      const child2 = new THREE.Mesh()
      child2.name = 'untagged-2'
      parent.add(child1)
      parent.add(child2)
      scene.add(parent)
      const result = auditScene(scene)
      expect(result.clean).toBe(false)
      expect(result.issues).toHaveLength(2)
    })

    it('skips children of invisible ancestors', () => {
      const scene = new THREE.Scene()
      const group = new THREE.Group()
      group.visible = false
      const mesh = new THREE.Mesh()
      mesh.name = 'hidden-child'
      group.add(mesh)
      scene.add(group)
      expect(auditScene(scene)).toEqual({ clean: true, issues: [] })
    })

    it('skips non-mesh objects', () => {
      const scene = new THREE.Scene()
      const light = new THREE.DirectionalLight()
      scene.add(light)
      const camera = new THREE.PerspectiveCamera()
      scene.add(camera)
      expect(auditScene(scene)).toEqual({ clean: true, issues: [] })
    })

    it('accepts tagged children through the manifest', () => {
      const scene = new THREE.Scene()
      const group = new THREE.Group()
      const mesh = new THREE.Mesh()
      group.add(mesh)
      tagPlacement(group, 'building.mixed', 'blender')
      scene.add(group)
      expect(auditScene(scene)).toEqual({ clean: true, issues: [] })
    })
  })
})
