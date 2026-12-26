// An opaque, double-sided rasterizer for the Voyager mesh. The output background
// stays transparent so it can be composited over the same sky as the WebGL view.
export function software(canvas, parts, images, THREE) {
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) throw new Error('No 2D drawing context available');
  const textures = images.map(image => {
    const surface = document.createElement('canvas');
    const w = surface.width = image.naturalWidth || image.width;
    const h = surface.height = image.naturalHeight || image.height;
    const ctx = surface.getContext('2d', {willReadFrequently: true});
    ctx.drawImage(image, 0, 0, w, h);
    return {w, h, rgba: ctx.getImageData(0, 0, w, h).data};
  });

  const modelView = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const light = new THREE.Vector3();
  // Pixel-space xy, depth, reciprocal w, uv/w, rgb gain/w, specular/w.
  const stride = 10;
  const verts = new Float32Array(stride * Math.max(...parts.map(p => p.positions.length / 3)));
  const dx = new Float64Array(stride), dy = new Float64Array(stride);
  let frame, zBuffer, pixels, W = 0, H = 0;

  function project(part, dish, camera) {
    const {positions: p, normals: n, uv} = part;
    const mv = modelView.elements, nm = normalMatrix.elements, pr = camera.projectionMatrix.elements;
    const lx = light.x, ly = light.y, lz = light.z;
    const near = camera.near || 0.05;
    const axial = camera.isOrthographicCamera;
    for (let i = 0, j = 0, t = 0; i < p.length; i += 3, j += stride, t += 2) {
      const x = p[i], y = p[i+1], z = p[i+2];
      const vx = mv[0]*x + mv[4]*y + mv[8]*z + mv[12];
      const vy = mv[1]*x + mv[5]*y + mv[9]*z + mv[13];
      const vz = mv[2]*x + mv[6]*y + mv[10]*z + mv[14];
      if (vz > -near) { verts[j+3] = 0; continue; }
      const q = 1 / (pr[3]*vx + pr[7]*vy + pr[11]*vz + pr[15]);
      verts[j] = (1 + (pr[0]*vx + pr[4]*vy + pr[8]*vz + pr[12])*q)*W*0.5;
      verts[j+1] = (1 - (pr[1]*vx + pr[5]*vy + pr[9]*vz + pr[13])*q)*H*0.5;
      verts[j+2] = (pr[2]*vx + pr[6]*vy + pr[10]*vz + pr[14])*q;
      verts[j+3] = q;
      verts[j+4] = uv[t]*q;
      verts[j+5] = uv[t+1]*q;

      const a = n[i], b = n[i+1], c = n[i+2];
      let nx = nm[0]*a + nm[3]*b + nm[6]*c;
      let ny = nm[1]*a + nm[4]*b + nm[7]*c;
      let nz = nm[2]*a + nm[5]*b + nm[8]*c;
      const eye = axial ? 0 : -1/Math.sqrt(vx*vx + vy*vy + vz*vz);
      const ex = vx*eye, ey = vy*eye, ez = axial ? 1 : vz*eye;
      const facing = nx*ex + ny*ey + nz*ez;
      const len = (facing < 0 ? -1 : 1) / Math.sqrt(nx*nx + ny*ny + nz*nz || 1);
      nx *= len; ny *= len; nz *= len;
      const cosine = nx*lx + ny*ly + nz*lz;
      const hx = lx + ex, hy = ly + ey, hz = lz + ez;
      const shine = Math.max(0, (hx*nx + hy*ny + hz*nz) / Math.sqrt(hx*hx + hy*hy + hz*hz || 1));
      const spec = cosine > 0 ? Math.pow(shine, dish ? 28 : 44) * (dish ? 12 : 45) : 0;
      const sun = Math.sqrt(Math.max(0, cosine)) * (dish ? 0.83 : 0.72);
      const fill = 0.41 + 0.10*ny + (dish ? 0.11 : 0);
      const rim = Math.max(0, 1 - facing*len);
      verts[j+6] = (fill + sun*1.12)*q;
      verts[j+7] = (fill*1.08 + sun*0.97)*q;
      verts[j+8] = (fill*1.22 + sun*0.78)*q;
      verts[j+9] = (spec + 9*rim*rim)*q;
    }
  }

  function raster(indices, tex) {
    const p = verts, src = tex.rgba, tw = tex.w, th = tex.h;
    for (let k = 0; k < indices.length; k += 3) {
      let a = indices[k]*stride, b = indices[k+1]*stride, c = indices[k+2]*stride;
      if (!p[a+3] || !p[b+3] || !p[c+3]) continue;
      let temp;
      if (p[a+1] > p[b+1]) { temp=a; a=b; b=temp; }
      if (p[b+1] > p[c+1]) { temp=b; b=c; c=temp; }
      if (p[a+1] > p[b+1]) { temp=a; a=b; b=temp; }
      const x0=p[a], y0=p[a+1], x1=p[b], y1=p[b+1], x2=p[c], y2=p[c+1];
      const top=Math.max(0,Math.ceil(y0-0.5)), bottom=Math.min(H,Math.ceil(y2-0.5));
      if (top >= bottom || Math.max(x0,x1,x2)<0 || Math.min(x0,x1,x2)>=W) continue;
      const bx=x1-x0, by=y1-y0, cx=x2-x0, cy=y2-y0;
      const area=bx*cy-by*cx;
      if (Math.abs(area)<1e-6) continue;
      const inv=1/area, left=cx/cy, upper=by ? bx/by : 0, lower=y2>y1 ? (x2-x1)/(y2-y1) : 0;
      for (let j=2; j<stride; j++) {
        const db=p[b+j]-p[a+j], dc=p[c+j]-p[a+j];
        dx[j]=(db*cy-dc*by)*inv;
        dy[j]=(dc*bx-db*cx)*inv;
      }
      // Scan only the covered spans, even on long diagonal antenna supports.
      for (let y=top; y<bottom; y++) {
        const sy=y+0.5-y0;
        const xa=x0+left*sy, xb=sy<by ? x0+upper*sy : x1+lower*(sy-by);
        const start=Math.max(0,Math.ceil(Math.min(xa,xb)-0.5));
        const end=Math.min(W,Math.ceil(Math.max(xa,xb)-0.5));
        if (end<=start) continue;
        let sx=start+0.5-x0;
        let depth=p[a+2]+dx[2]*sx+dy[2]*sy;
        for (let pixel=y*W+start, stop=y*W+end; pixel<stop; pixel++,sx++,depth+=dx[2]) {
          if (depth>=zBuffer[pixel] || depth>1) continue;
          zBuffer[pixel]=depth;
          const corr=1/(p[a+3]+dx[3]*sx+dy[3]*sy);
          const u=Math.min(tw-1,Math.max(0,(p[a+4]+dx[4]*sx+dy[4]*sy)*corr*tw-0.5));
          const v=Math.min(th-1,Math.max(0,(p[a+5]+dx[5]*sx+dy[5]*sy)*corr*th-0.5));
          const ix=u|0, iy=v|0;
          const tl=(iy*tw+ix)*4, tr=ix<tw-1 ? tl+4 : tl;
          const offset=iy<th-1 ? tw*4 : 0;
          const fx=u-ix, fy=v-iy;
          const aa=(1-fx)*(1-fy), ab=fx*(1-fy), ba=(1-fx)*fy, bb=fx*fy;
          const spec=(p[a+9]+dx[9]*sx+dy[9]*sy)*corr;
          for (let ch=0; ch<3; ch++) {
            const col=aa*src[tl+ch]+ab*src[tr+ch]+ba*src[tl+offset+ch]+bb*src[tr+offset+ch];
            const gain=(p[a+6+ch]+dx[6+ch]*sx+dy[6+ch]*sy)*corr;
            pixels[pixel*4+ch]=col*gain+spec;
          }
          pixels[pixel*4+3]=255;
        }
      }
    }
  }

  return function draw(camera, group, sunlight, width, height) {
    if (!(width>0 && height>0)) return;
    const scale=Math.min(760/Math.max(width,height),Math.max(1,globalThis.devicePixelRatio || 1));
    const w=Math.max(1,Math.round(width*scale)), h=Math.max(1,Math.round(height*scale));
    if (w!==W || h!==H || canvas.width!==w || canvas.height!==h) {
      W=canvas.width=w;
      H=canvas.height=h;
      frame=context.createImageData(W,H);
      pixels=frame.data;
      zBuffer=new Float32Array(W*H);
    }
    pixels.fill(0);
    zBuffer.fill(Infinity);
    camera.updateWorldMatrix(true,false);
    group.updateWorldMatrix(true,false);
    modelView.multiplyMatrices(camera.matrixWorldInverse,group.matrixWorld);
    normalMatrix.getNormalMatrix(modelView);
    light.copy(sunlight).transformDirection(camera.matrixWorldInverse);
    for (let i=0; i<parts.length; i++) {
      project(parts[i],i>0,camera);
      raster(parts[i].indices,textures[i===0?0:1]);
    }
    context.putImageData(frame,0,0);
  };
}
