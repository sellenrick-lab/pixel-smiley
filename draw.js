// Draws every pixel in one call on the graphics chip. smiley.js decides where
// the pixels are; this only puts them on screen.
const VERTEX=`
attribute vec3 pixel; // x, y, lit
uniform vec2 size;
uniform float cell;
varying float lit, side, box;
void main(){
 lit=pixel.z;
 side=cell*(.19+.64*lit);
 box=ceil(side)+2.;
 gl_PointSize=box;
 gl_Position=vec4(pixel.x/size.x*2.-1.,1.-pixel.y/size.y*2.,0.,1.);
}`
const FRAGMENT=`
precision mediump float;
varying float lit, side, box;
void main(){
 // Soften only the last screen pixel, so squares glide instead of jumping.
 vec2 d=abs(gl_PointCoord-.5)*box;
 vec2 edge=clamp(side*.5+.5-d,0.,1.);
 float a=edge.x*edge.y;
 gl_FragColor=vec4(mix(vec3(72.,76.,74.),vec3(192.,252.,56.),lit)/255.*a,a);
}`

function buildProgram(gl){
 const program=gl.createProgram()
 for(const [type,source] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,FRAGMENT]]){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader)
 }
 gl.bindAttribLocation(program,0,'pixel')
 gl.linkProgram(program)
 return program
}
// Try the shaders on a spare canvas, because a canvas that has used WebGL can't
// go back to plain drawing.
function shadersWork(){
 const gl=document.createElement('canvas').getContext('webgl')
 if(!gl)return false
 const works=gl.getProgramParameter(buildProgram(gl),gl.LINK_STATUS)
 gl.getExtension('WEBGL_lose_context')?.loseContext()
 return works
}

function createPainter(canvas){
 const gl=shadersWork()&&canvas.getContext('webgl',{alpha:false,antialias:false,depth:false})
 if(!gl)return flatPainter(canvas)
 let size,cell,data=new Float32Array(0)
 function setUp(){
  const program=buildProgram(gl)
  gl.useProgram(program)
  size=gl.getUniformLocation(program,'size');cell=gl.getUniformLocation(program,'cell')
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(16/255,17/255,18/255,1)
 }
 setUp()
 // Phones can take the graphics chip away from a page in the background.
 canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
 canvas.addEventListener('webglcontextrestored',()=>{setUp();wake()})
 // `back` is how far between two steps of movement this frame falls.
 return (dots,width,height,cellSize,back)=>{
  if(gl.isContextLost())return
  if(data.length!==dots.length*3)data=new Float32Array(dots.length*3)
  // Specks fill the buffer from the front and lit pixels from the back, so
  // lit pixels are drawn on top.
  let a=0,b=data.length
  for(const d of dots){
   const i=d.lit<.5?(a+=3)-3:b-=3
   data[i]=d.x-d.vx*back;data[i+1]=d.y-d.vy*back;data[i+2]=d.lit
  }
  gl.viewport(0,0,width,height)
  gl.uniform2f(size,width,height);gl.uniform1f(cell,cellSize)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
  gl.drawArrays(gl.POINTS,0,dots.length)
 }
}

// For the rare browser without WebGL: slower, but he still works.
function flatPainter(canvas){
 const ctx=canvas.getContext('2d')
 return (dots,width,height,cellSize)=>{
  ctx.clearRect(0,0,width,height)
  for(const lit of [false,true]){
   ctx.fillStyle=lit?'#c0fc38':'#484c4a'
   for(const d of dots)if(d.lit>=.5===lit){const s=cellSize*(.19+.64*d.lit);ctx.fillRect(d.x-s/2,d.y-s/2,s,s)}
  }
 }
}
