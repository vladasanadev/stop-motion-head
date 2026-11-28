// vision — Apple Vision helper for the stop-motion-head skill.
// Compiled once by setup.sh into bin/vision. All coordinates it prints are pixels,
// top-left origin, in the orientation-corrected image.
//
//   vision subject  <in> <out.png>            lift every foreground subject (props, objects)
//   vision person   <in> <out.png>            lift the person whose face is largest
//   vision faceinfo <in>                      JSON: faces with bbox, chin, quality, smile, eyes, mouth
//   vision scan     <video> [every=0.25] [maxSide=960]   JSON: per-sample face scores
//   vision grab     <video> <outdir> <t1> [t2 ...]       full-res frames as JPEG, named t<sec>.jpg

import AVFoundation
import CoreImage
import CoreImage.CIFilterBuiltins
import Foundation
import Vision

let srgb = CGColorSpace(name: CGColorSpace.sRGB)!
let ctx = CIContext(options: [.workingColorSpace: srgb])

func die(_ msg: String) -> Never {
    FileHandle.standardError.write((msg + "\n").data(using: .utf8)!)
    exit(1)
}

func loadCG(_ path: String) -> CGImage {
    let url = URL(fileURLWithPath: path)
    guard let ci = CIImage(contentsOf: url, options: [.applyOrientationProperty: true]) else {
        die("cannot read image: \(path)")
    }
    let img = ci.transformed(by: CGAffineTransform(translationX: -ci.extent.origin.x, y: -ci.extent.origin.y))
    guard let cg = ctx.createCGImage(img, from: img.extent, format: .RGBA8, colorSpace: srgb) else {
        die("cannot decode: \(path)")
    }
    return cg
}

func writePNG(_ ci: CIImage, _ path: String) {
    do {
        try ctx.writePNGRepresentation(of: ci, to: URL(fileURLWithPath: path), format: .RGBA8, colorSpace: srgb)
    } catch { die("write failed: \(error)") }
}

func printJSON(_ obj: Any) {
    let data = try! JSONSerialization.data(withJSONObject: obj, options: [.prettyPrinted, .sortedKeys])
    print(String(data: data, encoding: .utf8)!)
}

// MARK: - Faces

struct Face {
    var x, y, w, h: Double          // bbox, px, top-left origin
    var chinY: Double
    var mouthOpen: Double           // inner-lip height / face height
    var quality: Double
    var yaw: Double, roll: Double
    var smile = false, leftEyeClosed = false, rightEyeClosed = false

    var dict: [String: Any] {
        ["bbox": [x, y, w, h], "chin_y": chinY, "mouth_open": mouthOpen, "quality": quality,
         "yaw": yaw, "roll": roll, "smile": smile, "eyes_closed": leftEyeClosed || rightEyeClosed,
         "center": [x + w / 2, y + h / 2]]
    }
}

func detectFaces(_ cg: CGImage) -> [Face] {
    let W = Double(cg.width), H = Double(cg.height)
    let handler = VNImageRequestHandler(cgImage: cg, options: [:])
    let quality = VNDetectFaceCaptureQualityRequest()
    try? handler.perform([quality])
    let base = quality.results ?? []
    if base.isEmpty { return [] }
    let landmarks = VNDetectFaceLandmarksRequest()
    landmarks.inputFaceObservations = base
    try? handler.perform([landmarks])
    let lms = landmarks.results ?? []

    // CIDetector still gives the most reliable smile / blink flags.
    let det = CIDetector(ofType: CIDetectorTypeFace, context: ctx, options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])
    let feats = (det?.features(in: CIImage(cgImage: cg), options: [CIDetectorSmile: true, CIDetectorEyeBlink: true]) ?? [])
        .compactMap { $0 as? CIFaceFeature }

    var out: [Face] = []
    for obs in base {
        let bb = obs.boundingBox
        var f = Face(x: bb.minX * W, y: (1 - bb.maxY) * H, w: bb.width * W, h: bb.height * H,
                     chinY: (1 - bb.minY) * H, mouthOpen: 0, quality: Double(obs.faceCaptureQuality ?? 0),
                     yaw: obs.yaw?.doubleValue ?? 0, roll: obs.roll?.doubleValue ?? 0)
        let cx = bb.midX * W, cy = (1 - bb.midY) * H
        if let lm = lms.min(by: { hypot($0.boundingBox.midX * W - cx, (1 - $0.boundingBox.midY) * H - cy) <
                                  hypot($1.boundingBox.midX * W - cx, (1 - $1.boundingBox.midY) * H - cy) })?.landmarks {
            let size = CGSize(width: W, height: H)
            if let contour = lm.faceContour?.pointsInImage(imageSize: size), !contour.isEmpty {
                f.chinY = contour.map { H - Double($0.y) }.max()!
            }
            if let lips = lm.innerLips?.pointsInImage(imageSize: size), !lips.isEmpty {
                let ys = lips.map { Double($0.y) }
                f.mouthOpen = (ys.max()! - ys.min()!) / max(f.h, 1)
            }
        }
        if let feat = feats.min(by: { hypot($0.bounds.midX - cx, (H - $0.bounds.midY) - cy) <
                                      hypot($1.bounds.midX - cx, (H - $1.bounds.midY) - cy) }),
           hypot(feat.bounds.midX - cx, (H - feat.bounds.midY) - cy) < f.w {
            f.smile = feat.hasSmile
            f.leftEyeClosed = feat.leftEyeClosed
            f.rightEyeClosed = feat.rightEyeClosed
        }
        out.append(f)
    }
    return out.sorted { $0.w * $0.h > $1.w * $1.h }
}

// MARK: - Masks

/// Lifts foreground instances. If `pick` (normalized, top-left) is given, keeps only the
/// instance under that point so a person can be separated from the props around them.
func liftForeground(_ cg: CGImage, pick: CGPoint?) -> CIImage? {
    let handler = VNImageRequestHandler(cgImage: cg, options: [:])
    let req = VNGenerateForegroundInstanceMaskRequest()
    guard (try? handler.perform([req])) != nil, let obs = req.results?.first else { return nil }
    var instances = obs.allInstances
    if instances.isEmpty { return nil }
    if let p = pick {
        let mask = obs.instanceMask
        CVPixelBufferLockBaseAddress(mask, .readOnly)
        let w = CVPixelBufferGetWidth(mask), h = CVPixelBufferGetHeight(mask)
        let bpr = CVPixelBufferGetBytesPerRow(mask)
        let ptr = CVPixelBufferGetBaseAddress(mask)!.assumingMemoryBound(to: UInt8.self)
        // Sample a small cross around the point; faces sometimes sit on a mask hole (glasses glare).
        var label: UInt8 = 0
        for (dx, dy) in [(0, 0), (0, 4), (0, -4), (4, 0), (-4, 0), (0, 10)] {
            let mx = min(w - 1, max(0, Int(p.x * CGFloat(w)) + dx))
            let my = min(h - 1, max(0, Int(p.y * CGFloat(h)) + dy))
            label = ptr[my * bpr + mx]
            if label != 0 { break }
        }
        CVPixelBufferUnlockBaseAddress(mask, .readOnly)
        if label != 0 { instances = IndexSet(integer: Int(label)) }
    }
    guard let buf = try? obs.generateMaskedImage(ofInstances: instances, from: handler, croppedToInstancesExtent: false) else {
        return nil
    }
    return CIImage(cvPixelBuffer: buf)
}

func personMask(_ cg: CGImage) -> CIImage? {
    let handler = VNImageRequestHandler(cgImage: cg, options: [:])
    let req = VNGeneratePersonSegmentationRequest()
    req.qualityLevel = .accurate
    req.outputPixelFormat = kCVPixelFormatType_OneComponent8
    guard (try? handler.perform([req])) != nil, let buf = req.results?.first?.pixelBuffer else { return nil }
    let mask = CIImage(cvPixelBuffer: buf)
    return mask.transformed(by: CGAffineTransform(scaleX: CGFloat(cg.width) / mask.extent.width,
                                                  y: CGFloat(cg.height) / mask.extent.height))
}

/// Multiplies `image` alpha by a red-channel mask.
func applyMask(_ image: CIImage, _ mask: CIImage) -> CIImage {
    let f = CIFilter.blendWithRedMask()
    f.inputImage = image
    f.backgroundImage = CIImage(color: .clear).cropped(to: image.extent)
    f.maskImage = mask
    return f.outputImage!.cropped(to: image.extent)
}

/// Person only: the foreground lift gives crisp hair edges but can include props the person
/// touches, so it is clipped by a slightly grown person-segmentation mask.
func liftPerson(_ cg: CGImage, pick: CGPoint?) -> CIImage? {
    let seg = personMask(cg)
    guard let fg = liftForeground(cg, pick: pick) else {
        return seg.map { applyMask(CIImage(cgImage: cg), $0) }
    }
    guard let seg = seg else { return fg }
    let grow = CIFilter.morphologyMaximum()
    grow.inputImage = seg
    grow.radius = Float(max(4, Double(cg.width) / 250))
    let soft = grow.outputImage!.applyingGaussianBlur(sigma: 2).cropped(to: fg.extent)
    return applyMask(fg, soft)
}

// MARK: - Video

func makeGenerator(_ path: String, maxSide: Int?, exact: Bool) -> (AVAssetImageGenerator, Double) {
    let asset = AVURLAsset(url: URL(fileURLWithPath: path))
    let gen = AVAssetImageGenerator(asset: asset)
    gen.appliesPreferredTrackTransform = true
    if let m = maxSide { gen.maximumSize = CGSize(width: m, height: m) }
    let tol = exact ? CMTime.zero : CMTime(seconds: 0.06, preferredTimescale: 600)
    gen.requestedTimeToleranceBefore = tol
    gen.requestedTimeToleranceAfter = tol
    let duration = CMTimeGetSeconds(asset.duration)
    if !(duration > 0) { die("cannot read video: \(path)") }
    return (gen, duration)
}

// MARK: - Main

let args = CommandLine.arguments
guard args.count >= 3 else {
    die("usage: vision subject|person|faceinfo|scan|grab ... (see header of vision.swift)")
}
let cmd = args[1]

switch cmd {
case "subject":
    guard args.count >= 4 else { die("vcut subject <in> <out.png>") }
    let cg = loadCG(args[2])
    guard let out = liftForeground(cg, pick: nil) else { die("no foreground subject found") }
    writePNG(out, args[3])

case "person":
    guard args.count >= 4 else { die("vcut person <in> <out.png>") }
    let cg = loadCG(args[2])
    let faces = detectFaces(cg)
    var pick: CGPoint? = nil
    if let f = faces.first {
        pick = CGPoint(x: (f.x + f.w / 2) / Double(cg.width), y: (f.y + f.h * 0.75) / Double(cg.height))
    }
    guard let out = liftPerson(cg, pick: pick) else { die("no person found") }
    writePNG(out, args[3])

case "faceinfo":
    let cg = loadCG(args[2])
    printJSON(["width": cg.width, "height": cg.height, "faces": detectFaces(cg).map { $0.dict }])

case "scan":
    let every = args.count > 3 ? Double(args[3]) ?? 0.25 : 0.25
    let maxSide = args.count > 4 ? Int(args[4]) ?? 960 : 960
    let (gen, duration) = makeGenerator(args[2], maxSide: maxSide, exact: false)
    var samples: [[String: Any]] = []
    var t = 0.0
    while t < duration - 0.05 {
        if let cg = try? gen.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil) {
            let faces = detectFaces(cg)
            samples.append(["t": (t * 100).rounded() / 100, "width": cg.width, "height": cg.height,
                            "faces": faces.prefix(3).map { $0.dict }])
        }
        t += every
    }
    printJSON(["duration": duration, "samples": samples])

case "grab":
    guard args.count >= 5 else { die("vcut grab <video> <outdir> <t1> [t2 ...]") }
    let (gen, _) = makeGenerator(args[2], maxSide: nil, exact: true)
    let outdir = args[3]
    try? FileManager.default.createDirectory(atPath: outdir, withIntermediateDirectories: true)
    for ts in args[4...] {
        guard let t = Double(ts) else { continue }
        guard let cg = try? gen.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil) else {
            FileHandle.standardError.write("skip \(ts): no frame\n".data(using: .utf8)!)
            continue
        }
        let path = "\(outdir)/t\(String(format: "%.2f", t)).jpg"
        try? ctx.writeJPEGRepresentation(of: CIImage(cgImage: cg), to: URL(fileURLWithPath: path), colorSpace: srgb,
                                         options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.95])
        print(path)
    }

default:
    die("unknown command \(cmd)")
}
