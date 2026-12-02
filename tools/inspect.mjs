import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import { getBounds } from '@gltf-transform/functions';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const n of process.argv.slice(2)) { const d = await io.read(`public/assets/models/${n}.glb`); console.log('==', n);
  d.getRoot().listNodes().forEach((nd) => { if (nd.getMesh()) { const b = getBounds(nd); console.log(' node', nd.getName(), '->', nd.getMesh().listPrimitives().map((p) => p.getMaterial()?.getName()).join(','), b.max.map((v, i) => +(v - b.min[i]).toFixed(2)).join('x')); } }); }
