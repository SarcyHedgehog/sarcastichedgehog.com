const aliases = {
  off: "off", on: "standby", powered: "standby", idle: "standby", standby: "standby", powered_idle: "standby",
  fan: "fan_only", no_heat: "fan_only", fan_only: "fan_only", low_heat: "low_heat", high_heat: "high_heat",
};

export function heaterMode(entity) {
  if (!entity?.available) return "unknown";
  const state = String(entity.state ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  return Object.hasOwn(aliases, state) ? aliases[state] : "unknown";
}

export function createFanHeater(T, item) {
  const group = new T.Group();
  group.name = "Portable fan heater";
  group.position.set(...item.position);
  group.rotation.y = item.rotation ?? 0;
  const standard = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .68, ...extra });
  const shell = standard(0xe7e4dc), trim = standard(0xc4c5bd), dark = standard(0x20252a);
  const vent = standard(0x343a40), rubber = standard(0x313134);
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const rounded = (width, height, depth, radius, bevel) => {
    const x = width / 2 - bevel, y = height / 2 - bevel, r = radius - bevel;
    const s = new T.Shape();
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    return new T.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelThickness: bevel,
      bevelSize: bevel, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, bevel - depth / 2);
  };
  const body = add(group, rounded(.29, .32, .20, .055, .019), shell, 0, .176, 0);
  body.castShadow = body.receiveShadow = true;
  for (const x of [-.092, .092]) {
    add(group, rounded(.055, .034, .167, .014, .006), trim, x, .019, 0).castShadow = true;
    add(group, new T.BoxGeometry(.044, .004, .13), rubber, x, .002, 0);
  }

  add(group, rounded(.234, .203, .012, .032, .004), dark, 0, .145, .102);
  const rotor = new T.Group(); rotor.position.set(0, .145, .111); group.add(rotor);
  const blade = new T.Shape();
  blade.moveTo(.014, -.006); blade.quadraticCurveTo(.043, -.044, .076, -.026);
  blade.bezierCurveTo(.096, .018, .057, .027, .016, .013); blade.closePath();
  const bladeGeo = new T.ShapeGeometry(blade, 8);
  const bladeMat = standard(0x8499a2, { side: T.DoubleSide });
  for (let i = 0; i < 5; i++) add(rotor, bladeGeo, bladeMat, 0, 0, 0).rotation.z = i * Math.PI * .4;
  add(rotor, new T.CircleGeometry(.023, 20), vent, 0, 0, .001);

  const elementMat = standard(0x29272a, { emissive: 0xff6600, emissiveIntensity: 0 });
  const elementGeo = new T.BoxGeometry(.164, .003, .003);
  for (let i = -2; i <= 2; i++) add(group, elementGeo, elementMat, 0, .145 + i * .030, .113);
  const louver = rounded(.214, .009, .013, .004, .002);
  for (let i = 0; i < 13; i++) {
    const slat = add(group, louver, vent, 0, .059 + i * .0144, .126);
    slat.rotation.x = -.26;
    slat.scale.x = i === 0 || i === 12 ? .87 : 1;
  }

  // Recessed-looking perforations on the side intake, in one draw call.
  const holes = [];
  for (let row = -6; row <= 6; row++) for (let col = -5; col <= 5; col++) {
    const y = row * .012, z = (col + (row % 2) * .5) * .012;
    if ((y / .077) ** 2 + (z / .069) ** 2 <= 1) holes.push([y, z]);
  }
  const intake = new T.InstancedMesh(new T.CircleGeometry(.0034, 8).rotateY(Math.PI / 2), dark, holes.length);
  const transform = new T.Matrix4();
  holes.forEach(([y,z], i) => intake.setMatrixAt(i, transform.makeTranslation(.1455, .162 + y, z)));
  group.add(intake);

  const cylinder = (r, length) => new T.CylinderGeometry(r, r, length, 28).rotateX(Math.PI / 2);
  for (const x of [-.047, .047]) {
    add(group, cylinder(.036, .004), trim, x, .278, .100);
    add(group, cylinder(.029, .015), shell, x, .278, .109);
    add(group, new T.BoxGeometry(.0035, .013, .002), dark, x + .011, .293, .117).rotation.z = -.57;
  }
  const pilot = new T.MeshBasicMaterial({ color: 0x442021 });
  add(group, new T.CircleGeometry(.0054, 16), pilot, .096, .274, .103);

  const glow = new T.PointLight(0xff5b17, 0, .85, 2);
  glow.position.set(0, .14, .175); group.add(glow);
  const airflow = Array.from({ length: 6 }, (_, i) => {
    const points = Array.from({ length: 11 }, (_, j) => {
      const u = j / 10;
      return new T.Vector3((i % 3 - 1) * (.052 + u * .025), .08 + Math.floor(i / 3) * .083 + u*u*.032, u*.27);
    });
    const material = new T.LineBasicMaterial({ transparent: true, depthWrite: false });
    const line = new T.Line(new T.BufferGeometry().setFromPoints(points), material);
    group.add(line);
    return line;
  });

  let running = false, strength = 0, lastTime;
  function update(entity) {
    const mode = heaterMode(entity), high = mode === "high_heat", low = mode === "low_heat";
    running = high || low || mode === "fan_only";
    strength = high ? .80 : low ? .51 : .37;
    pilot.color.setHex(mode === "unknown" || mode === "off" ? 0x442021 : 0xff613b);
    elementMat.emissiveIntensity = high ? 3.2 : low ? .85 : 0;
    glow.color.setHex(high ? 0xff5422 : 0xffb266);
    glow.intensity = high ? .75 : low ? .20 : 0;
    airflow.forEach((line, i) => {
      line.visible = running && (high || i < (low ? 5 : 3));
      line.material.color.setHex(high ? 0xff7442 : low ? 0xffbc6a : 0xa4e7ff);
    });
  }
  function animate(time) {
    const elapsed = Math.min(50, time - (lastTime ?? time)); lastTime = time;
    if (!running) return;
    rotor.rotation.z -= elapsed * .011;
    airflow.forEach((line, i) => {
      if (!line.visible) return;
      const phase = (time * .00095 + i * .23) % 1;
      line.position.z = .146 + phase * .21;
      line.material.opacity = Math.sin(phase * Math.PI) * strength;
    });
  }
  update();
  return { group, update, animate };
}
