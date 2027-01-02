// The offline check of a picture of his (Picture.swift, the app's own code) on a Mac without a phone: a made-up picture, held sideways and with a place in it, goes in.
//   swiftc modules/media/ios/Picture.swift modules/media/test/main.swift -o picture-offline && ./picture-offline
// Each check prints one line "picture-offline ok: ..." or "picture-offline FAIL: ..." (then exit 1); the last line is "picture-offline: PASS".
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

func check(_ ok: Bool, _ what: String) {
  print("picture-offline \(ok ? "ok" : "FAIL"): \(what)")
  if !ok { exit(1) }
}

// blue, with its first quarter (top left) red; or nothing but glass
func drawn(_ width: Int, _ height: Int, glass: Bool = false) -> CGImage {
  let page = CGContext(
    data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  if !glass {
    page.setFillColor(red: 0, green: 0, blue: 1, alpha: 1)
    page.fill(CGRect(x: 0, y: 0, width: width, height: height))
    page.setFillColor(red: 1, green: 0, blue: 0, alpha: 1)
    page.fill(CGRect(x: 0, y: height / 2, width: width / 2, height: height - height / 2))   // the foot of this page is 0
  }
  return page.makeImage()!
}

func file(_ image: CGImage, _ type: UTType, _ says: [CFString: Any] = [:]) -> Data {
  let data = NSMutableData()
  let to = CGImageDestinationCreateWithData(data as CFMutableData, type.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(to, image, says as CFDictionary)
  check(CGImageDestinationFinalize(to), "a made-up \(type.preferredFilenameExtension ?? "picture") of \(image.width) x \(image.height)")
  return data as Data
}

func reads(_ data: Data) -> (image: CGImage, says: [CFString: Any], type: String) {
  let source = CGImageSourceCreateWithData(data as CFData, nil)!
  let says = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any] ?? [:]
  return (CGImageSourceCreateImageAtIndex(source, 0, nil)!, says, CGImageSourceGetType(source).map { $0 as String } ?? "")
}

// the colour of one point, counted from the top left
func colour(_ image: CGImage, _ x: Int, _ y: Int) -> String {
  var rgba = [UInt8](repeating: 0, count: 4)
  rgba.withUnsafeMutableBytes { bytes in
    let page = CGContext(
      data: bytes.baseAddress, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    page.draw(image.cropping(to: CGRect(x: x, y: y, width: 1, height: 1))!, in: CGRect(x: 0, y: 0, width: 1, height: 1))
  }
  let bright = rgba.map { $0 > 200 }, dark = rgba.map { $0 < 60 }
  if bright[0], bright[1], bright[2] { return "white" }
  if bright[0], dark[1], dark[2] { return "red" }
  if dark[0], dark[1], bright[2] { return "blue" }
  return "\(rgba)"
}

// 6: the phone was held so that the first column of the file is the top of what he saw
let sideways = file(drawn(3000, 2000), .jpeg, [
  kCGImagePropertyOrientation: 6,
  kCGImagePropertyGPSDictionary: [kCGImagePropertyGPSLatitude: 10.5, kCGImagePropertyGPSLatitudeRef: "N", kCGImagePropertyGPSLongitude: 20.5, kCGImagePropertyGPSLongitudeRef: "E"] as [CFString: Any],
  kCGImagePropertyExifDictionary: [kCGImagePropertyExifDateTimeOriginal: "2001:02:03 04:05:06"] as [CFString: Any],
  kCGImagePropertyTIFFDictionary: [kCGImagePropertyTIFFModel: "a made-up phone"] as [CFString: Any],
])
check(reads(sideways).says[kCGImagePropertyGPSDictionary] != nil, "the picture that goes in says where it was taken")

guard let made = Picture.ready(sideways) else {
  check(false, "a picture comes out")
  exit(1)
}
let whole = reads(made.whole), small = reads(made.small)
check(whole.type == UTType.jpeg.identifier && small.type == UTType.jpeg.identifier, "both are JPEGs (\(made.whole.count) and \(made.small.count) bytes)")
check((1044...1046).contains(whole.image.width) && whole.image.height == 1568, "the whole one stands upright, its longest side 1568: \(whole.image.width) x \(whole.image.height)")
check(max(small.image.width, small.image.height) == 160 && small.image.width < small.image.height, "the small one: \(small.image.width) x \(small.image.height)")
check(colour(whole.image, 900, 100) == "red" && colour(whole.image, 100, 100) == "blue" && colour(whole.image, 900, 1400) == "blue", "its red corner is where he saw it, top right")
for (name, one) in [("whole", whole), ("small", small)] {
  let exif = one.says[kCGImagePropertyExifDictionary] as? [CFString: Any], tiff = one.says[kCGImagePropertyTIFFDictionary] as? [CFString: Any]
  check(one.says[kCGImagePropertyGPSDictionary] == nil, "no place in the \(name) one")
  check(exif?[kCGImagePropertyExifDateTimeOriginal] == nil && tiff?[kCGImagePropertyTIFFModel] == nil, "no hour and no phone in the \(name) one")
  check((one.says[kCGImagePropertyOrientation] as? Int ?? 1) == 1, "the \(name) one needs no turning")
}

let little = Picture.ready(file(drawn(300, 200), .png)).map { reads($0.whole).image }
check(little?.width == 300 && little?.height == 200, "a little one stays as large as it is")
check(Picture.ready(file(drawn(40, 40, glass: true), .png)).map { colour(reads($0.whole).image, 20, 20) } == "white", "what was see-through lies on white")
check(Picture.ready(Data("no picture at all".utf8)) == nil, "words are no picture")
print("picture-offline: PASS")
