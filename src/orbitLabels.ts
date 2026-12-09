export type Rect = { left:number; top:number; right:number; bottom:number };
type Size = { width:number; height:number };

const alphaBounds = new Map<string, {left:number;top:number;right:number;bottom:number}>();
// Item PNGs often contain a lot of transparent padding. Anchor the label to
// the visible garment rather than the bottom of that invisible square.
export function visibleImageRect(image:HTMLImageElement, origin:Rect): Rect | null {
  if (!image.complete || !image.naturalWidth || !image.naturalHeight) return null;
  let bounds=alphaBounds.get(image.currentSrc);
  if (!bounds) {
    try {
      const canvas=document.createElement('canvas');
      const ratio=Math.min(1,256/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if (!ctx) return null;
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
      let left=canvas.width,top=canvas.height,right=-1,bottom=-1;
      for(let y=0;y<canvas.height;y++) for(let x=0;x<canvas.width;x++) if(data[(y*canvas.width+x)*4+3]>=48) {
        left=Math.min(left,x); top=Math.min(top,y); right=Math.max(right,x); bottom=Math.max(bottom,y);
      }
      if(right<left) return null;
      bounds={left:left/canvas.width,top:top/canvas.height,right:(right+1)/canvas.width,bottom:(bottom+1)/canvas.height};
      alphaBounds.set(image.currentSrc,bounds);
    } catch { return null; }
  }
  const box=image.getBoundingClientRect();
  const fit=Math.min(box.width/image.naturalWidth,box.height/image.naturalHeight);
  const width=image.naturalWidth*fit,height=image.naturalHeight*fit;
  const left=box.left+(box.width-width)/2-origin.left,top=box.top+(box.height-height)/2-origin.top;
  return {left:left+bounds.left*width,top:top+bounds.top*height,right:left+bounds.right*width,bottom:top+bounds.bottom*height};
}

// Rectangles are measured in screen pixels so transformed board coordinates,
// label sizes, neighbouring items and viewport boundaries use the same space.
export function placeOrbitLabel(item:Rect, size:Size, _obstacles:Rect[], viewport:Size, gap:number, _required:boolean): Rect | null {
  const left=Math.max(4,Math.min((item.left+item.right-size.width)/2,viewport.width-size.width-4));
  const top=item.bottom+gap;
  // Never move a label above its item; hide it when there is no room below.
  if (top+size.height>viewport.height-4 || top<4) return null;
  return {left,top,right:left+size.width,bottom:top+size.height};
}
