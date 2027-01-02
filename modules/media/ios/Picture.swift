// One picture of his, made ready for her: upright, its longest side at most `most` px, a JPEG on white, and nothing in it of what the camera wrote (the place, the hour, the phone).
// It is drawn anew, so no word of the old file can come along. Only ImageIO and Core Graphics: any thread may do it, and test/main.swift checks it on a Mac without a phone.
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

enum Picture {
  static let most = 1568     // her eyes take no more: home makes a larger one smaller, and here it costs his line the time
  static let small = 160     // for the tile in his line

  // nil: it is no picture, or it does not open
  static func ready(_ data: Data) -> (whole: Data, small: Data)? {
    guard let image = upright(data),
      let whole = jpeg(image, longest: most, quality: 0.85),
      let tile = jpeg(image, longest: small, quality: 0.7)
    else { return nil }
    return (whole: whole, small: tile)
  }

  // ImageIO reads a large picture small right away, so 48 megapixels need not stand in the memory whole, and it turns the picture the way the phone was held
  private static func upright(_ data: Data) -> CGImage? {
    let sparing: [CFString: Any] = [kCGImageSourceShouldCache: false]
    guard let source = CGImageSourceCreateWithData(data as CFData, sparing as CFDictionary) else { return nil }
    let how: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: most,
    ]
    return CGImageSourceCreateThumbnailAtIndex(source, CGImageSourceGetPrimaryImageIndex(source), how as CFDictionary)
  }

  // never larger than it is. On white: what was see-through would be black in a JPEG, and black letters on it gone
  private static func jpeg(_ image: CGImage, longest: Int, quality: Double) -> Data? {
    let scale = min(1, Double(longest) / Double(max(image.width, image.height, 1)))
    let width = max(1, Int((Double(image.width) * scale).rounded()))
    let height = max(1, Int((Double(image.height) * scale).rounded()))
    guard let colours = CGColorSpace(name: CGColorSpace.sRGB),
      let page = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: colours,
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
    else { return nil }
    let all = CGRect(x: 0, y: 0, width: width, height: height)
    page.setFillColor(red: 1, green: 1, blue: 1, alpha: 1)
    page.fill(all)
    page.interpolationQuality = .high
    page.draw(image, in: all)
    let file = NSMutableData()
    guard let drawn = page.makeImage(),
      let to = CGImageDestinationCreateWithData(file as CFMutableData, UTType.jpeg.identifier as CFString, 1, nil)
    else { return nil }
    let options: [CFString: Any] = [kCGImageDestinationLossyCompressionQuality: quality]
    CGImageDestinationAddImage(to, drawn, options as CFDictionary)
    return CGImageDestinationFinalize(to) ? file as Data : nil
  }
}
