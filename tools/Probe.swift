// Standalone Metal feasibility probe. Run from the repository root.
import Foundation
import Metal
import CoreGraphics
import ImageIO

let width = 1920, height = 1080
guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else {
    fatalError("Metal device unavailable")
}
let shaders = """
#include <metal_stdlib>
using namespace metal;
float hash(float n) { return fract(sin(n*15.3f)*4831.293f); }
constant float3 light = float3(0, 2.4, 14);
constant float3 warm = float3(1,.48,.13);
float4 project(float3 p) { return float4(p.xy * float2(.9,1.6), p.z-.1, p.z); }
struct Surface { float4 position [[position]]; float3 world; float3 normal; };
vertex Surface solid(uint i [[vertex_id]], uint j [[instance_id]], constant float& t [[buffer(0)]]) {
    const uint indices[] = {0,1,2,2,1,3};
    uint face = i/6, axis = face/2, k = indices[i%6];
    float3 n = 0, q = 0;
    n[axis] = face%2 ? 1 : -1;
    q[(axis+1)%3] = k%2 ? 1 : -1;
    q[(axis+2)%3] = k/2 ? 1 : -1;
    float3 p = (n+q) * float3(.63,.39,.45);
    if (!j) {
        p = (n+q)*float3(30,.1,18) + float3(0,-3.6,18.3);
    } else {
        float s = float(j-1), side = (j%2) ? -1 : 1;
        float age = max(0.f, t*1.35f - .65f*hash(s));
        float a = side * age * (hash(s+7)*4-2);
        float2x2 rot = float2x2(cos(a),sin(a),-sin(a),cos(a));
        n.xy = rot*n.xy;
        p.xy = rot*p.xy;
        p += float3(side*(4.7f + 1.29f*(int(s/2)%4) - age*hash(s+3)*2),
                    max(-2.8f, -2.6f + .86f*floor(s/8) - 4.9f*age*age),
                    12.f - age*hash(s+2)*5);
    }
    return {project(p),p,n};
}
fragment float4 lit(Surface in [[stage_in]], constant float& t [[buffer(0)]]) {
    float3 d = light-in.world;
    float diffuse = max(0.f,dot(normalize(d),in.normal));
    float seams = all(fract(in.world.xz*.55f) > .015f) ? 1 : .45;
    float3 base = float3(.09,.12,.19)+warm*diffuse*(1.4-t*.8)*27/(3+dot(d,d));
    return float4(base*seams,1);
}
struct Spark { float4 position [[position]]; float size [[point_size]]; float3 color; };
vertex Spark spark(uint i [[vertex_id]], constant float& t [[buffer(0)]]) {
    float u = hash(i+1), h = hash(i*3+12)*2-1;
    float a = hash(i*5+19)*6.283185f, r = sqrt(1-h*h);
    float3 dir = float3(r*cos(a),h,r*sin(a));
    float3 p = light + dir*(.7+3.8*t)*pow(u,.48f);
    p.y -= t*t*1.8;
    float v = hash(i+3);
    return {project(p), 2.f+14.f*v*v*v, mix(warm,float3(1,.94,.75),u)*(1-t*.58)};
}
fragment float4 glow(Spark in [[stage_in]], float2 uv [[point_coord]]) {
    float2 d = uv-.5;
    float f = dot(d,d);
    return float4(in.color*(.7*exp(-130*f)+.09*exp(-14*f)),1);
}
"""
let library = try device.makeLibrary(source: shaders, options: nil)
func pipeline(_ vertex: String, _ fragment: String, additive: Bool) throws -> MTLRenderPipelineState {
    let descriptor = MTLRenderPipelineDescriptor()
    descriptor.vertexFunction = library.makeFunction(name: vertex)
    descriptor.fragmentFunction = library.makeFunction(name: fragment)
    descriptor.depthAttachmentPixelFormat = .depth32Float
    let color = descriptor.colorAttachments[0]!
    color.pixelFormat = .rgba8Unorm
    color.isBlendingEnabled = additive
    color.destinationRGBBlendFactor = .one
    return try device.makeRenderPipelineState(descriptor: descriptor)
}
let solids = try pipeline("solid","lit",additive: false)
let sparks = try pipeline("spark","glow",additive: true)
let options = MTLDepthStencilDescriptor()
options.depthCompareFunction = .lessEqual
options.isDepthWriteEnabled = true
let write = device.makeDepthStencilState(descriptor: options)
options.isDepthWriteEnabled = false
let read = device.makeDepthStencilState(descriptor: options)
func texture(_ format: MTLPixelFormat) -> MTLTexture {
    let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: format, width: width, height: height, mipmapped: false)
    d.storageMode = format == .depth32Float ? .private : .shared
    d.usage = .renderTarget
    return device.makeTexture(descriptor: d)!
}
let target = texture(.rgba8Unorm), pass = MTLRenderPassDescriptor()
pass.colorAttachments[0].texture = target
pass.colorAttachments[0].loadAction = .clear
pass.colorAttachments[0].storeAction = .store
pass.colorAttachments[0].clearColor = MTLClearColorMake(0.02,0.035,0.08,1)
pass.depthAttachment.texture = texture(.depth32Float)
pass.depthAttachment.loadAction = .clear
pass.depthAttachment.storeAction = .dontCare
func snapshot() {
    var bytes = Data(count: width*height*4)
    bytes.withUnsafeMutableBytes { target.getBytes($0.baseAddress!, bytesPerRow: width*4,
        from: MTLRegionMake2D(0,0,width,height), mipmapLevel: 0) }
    let image = CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: width*4,
        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
        provider: CGDataProvider(data: bytes as CFData)!, decode: nil, shouldInterpolate: false, intent: .defaultIntent)!
    let url = URL(fileURLWithPath: ".build/probe.png")
    let out = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil)!
    CGImageDestinationAddImage(out, image, nil)
    precondition(CGImageDestinationFinalize(out))
}
print(device.name, width, height)
for count in [2000, 20000] {
    var frame = [Double](), gpu = [Double]()
    for i in -60..<360 {
        autoreleasepool {
            let start = DispatchTime.now().uptimeNanoseconds
            var t = Float((i+120)%120)/120
            let cb = queue.makeCommandBuffer()!, encoder = cb.makeRenderCommandEncoder(descriptor: pass)!
            encoder.setVertexBytes(&t, length: 4, index: 0)
            encoder.setFragmentBytes(&t, length: 4, index: 0)
            encoder.setRenderPipelineState(solids)
            encoder.setDepthStencilState(write)
            encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 36, instanceCount: 73)
            encoder.setDepthStencilState(read)
            encoder.setRenderPipelineState(sparks)
            encoder.drawPrimitives(type: .point, vertexStart: 0, vertexCount: count)
            encoder.endEncoding()
            cb.commit()
            cb.waitUntilCompleted()
            precondition(cb.status == .completed, String(describing: cb.error))
            if i >= 0 {
                frame.append(Double(DispatchTime.now().uptimeNanoseconds-start)/1e6)
                gpu.append((cb.gpuEndTime-cb.gpuStartTime)*1000)
            }
        }
    }
    for (name,times) in [("wall",frame), ("GPU",gpu)] {
        let sorted = times.sorted()
        print(count, name, "ms p50, p95, p99", [0.50,0.95,0.99].map { sorted[Int(ceil($0 * Double(times.count)))-1] })
    }
}
snapshot()
