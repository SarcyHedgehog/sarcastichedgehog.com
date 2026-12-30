export function buildStudyOutlets(THREE, parent, devices, bind) {
  const casing = new THREE.MeshStandardMaterial({ color: 0x20272c, roughness: .55 });
  const face = new THREE.MeshStandardMaterial({ color: 0x0d1114, roughness: .4 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x050607 });
  const housing = new THREE.BoxGeometry(.27, .22, .08);
  const faceplate = new THREE.BoxGeometry(.23, .17, .025);
  const hole = new THREE.BoxGeometry(.018, .008, .004);
  const led = new THREE.CircleGeometry(.009, 12).rotateY(Math.PI);
  for (const outlet of devices.filter(device => device.type === "outside-socket")) {
    const group = new THREE.Group();
    group.name = outlet.name;
    group.position.set(...outlet.position);
    group.rotation.y = Math.PI / 2;
    parent.add(group);
    const add = (geometry, material, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    add(housing, casing, 0, 0, 0);
    add(faceplate, face, 0, 0, -.052);
    for (const [x, y] of [[0,.021], [-.036,-.018], [.036,-.018]]) add(hole, recess, x, y, -.067);
    const indicator = new THREE.MeshBasicMaterial({ color: 0x38251f });
    add(led, indicator, .085, .055, -.067);
    bind(outlet.entityId, on => indicator.color.setHex(on ? 0xffb764 : 0x38251f));
  }
}
