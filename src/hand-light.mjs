import * as T from 'three'

// The world and first-person cameras share a viewpoint, but their fields of
// view differ. Project actual weapon positions, not screen UVs, into sunlight.
// The arms are modeled a little larger than the meters used for the world.
const scale = new T.Vector3(0.78, 0.78, 0.78)
export function handLight(key, mobile) {
  const shadow = key.shadow
  key.castShadow = true
  const atlas = { value: null }
  const texels = { value: new T.Vector2() }
  const projection = { value: new T.Matrix4() }
  const copies = new WeakMap()
  if (mobile) {
    // The light borrows the arena atlas. Never clear or render into it.
    shadow.autoUpdate = false
    shadow.intensity = 0.87
  } else {
    // A tight second frustum resolves the shadow of the optic, small parts
    // and fingers on one another, which a level-wide map cannot resolve.
    key.target.position.set(0.08, -0.16, -0.68)
    key.target.updateMatrixWorld()
    shadow.mapSize.set(768, 768)
    shadow.bias = -0.00014
    shadow.normalBias = 0.00065
    shadow.intensity = 0.86
    Object.assign(shadow.camera, { left: -0.98, right: 0.98, top: 0.98, bottom: -0.98, near: 0.05, far: 5 })
    shadow.camera.updateProjectionMatrix()
  }
  function litMaterial(source) {
    if (copies.has(source)) return copies.get(source)
    // Keep the shared menu material independent from the level and camera.
    const m = source.clone()
    const key = source.customProgramCacheKey()
    m.customProgramCacheKey = () => key + '-arena-sun'
    m.onBeforeCompile = (shader, renderer) => {
      source.onBeforeCompile(shader, renderer)
      shader.uniforms.outdoorMap = atlas
      shader.uniforms.outdoorSize = texels
      shader.uniforms.toOutdoor = projection
      // Apply only to directional illumination. Muzzle light and bounce
      // from street lamps must still illuminate recessed surfaces.
      const lights = T.ShaderChunk.lights_fragment_begin.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        `getDirectionalLightInfo( directionalLight, directLight );
         #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
           directLight.color *= getShadow(outdoorMap,outdoorSize,.87,-.00025,1.,toOutdoor*vec4(-vViewPosition,1.));
         #endif`,
      )
      shader.fragmentShader =
        'uniform sampler2D outdoorMap; uniform vec2 outdoorSize; uniform mat4 toOutdoor;\n' +
        shader.fragmentShader.replace('#include <lights_fragment_begin>', lights)
    }
    copies.set(source, m)
    copies.set(m, m)
    return m
  }
  function bind(root) {
    root.traverse((node) => {
      if (!node.isMesh || !node.material.isMeshStandardMaterial || node.material.transparent) return
      node.receiveShadow = true
      if (!mobile) {
        node.castShadow = true
        node.material = litMaterial(node.material)
      }
    })
  }
  const inverse = new T.Quaternion()
  function sync(sun, camera) {
    // Run after the main scene renders. Its light matrix and camera pose
    // must be from this frame, including view kick and breathing.
    key.position
      .copy(sun.position)
      .normalize()
      .applyQuaternion(inverse.copy(camera.quaternion).invert())
      .multiplyScalar(2.5)
      .add(key.target.position)
    key.color.copy(sun.color)
    key.intensity = sun.intensity * 0.88
    const world = sun.shadow
    projection.value.multiplyMatrices(world.matrix, camera.matrixWorld).scale(scale)
    if (mobile) {
      shadow.map = world.map
      shadow.matrix.copy(projection.value)
      shadow.mapSize.copy(world.mapSize)
      shadow.bias = world.bias
    } else {
      atlas.value = world.map?.texture
      texels.value.copy(world.mapSize)
    }
  }
  return { bind, sync }
}
