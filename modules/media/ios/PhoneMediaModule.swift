// Apple's own pickers: for what he gives her (pick: a photo, the camera, a file; src/phone/pick.ts) and the older one of screenshots alone (pickScreenshot; src/jobs/media.ts).
// Uses Apple's out-of-process PHPickerViewController (PhotosUI, iOS 16+ PHPickerFilter.screenshots) so no photo
// library permission is requested, loads image bytes strictly in memory, and sends nothing over the network.
import AVFoundation
import ExpoModulesCore
import PhotosUI
import UIKit
import UniformTypeIdentifiers

private let MAX_RAW_BYTES = 5_800_000   // ~7.73 MiB base64, safely under the 8 MiB toss ceiling

private final class PickerSession: NSObject, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
  private var done: (([String: Any]) -> Void)?

  init(done: @escaping ([String: Any]) -> Void) {
    self.done = done
  }

  private func finish(_ result: [String: Any]) {
    DispatchQueue.main.async {
      guard let cb = self.done else { return }
      self.done = nil
      cb(result)
    }
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    finish(["canceled": true])
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    guard let first = results.first else {
      finish(["canceled": true])
      return
    }
    let provider = first.itemProvider
    let name = provider.suggestedName ?? "screenshot"
    guard provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) else {
      finish(["canceled": false, "error": "The selected item is not an image."])
      return
    }
    provider.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, error in
      if let error = error {
        self.finish(["canceled": false, "error": error.localizedDescription])
        return
      }
      guard var bytes = data, !bytes.isEmpty else {
        self.finish(["canceled": false, "error": "Could not read the selected image."])
        return
      }
      if bytes.count > MAX_RAW_BYTES,
         let image = UIImage(data: bytes),
         let jpeg = image.jpegData(compressionQuality: 0.82) {
        bytes = jpeg
      }
      self.finish([
        "canceled": false,
        "base64": bytes.base64EncodedString(),
        "bytes": bytes.count,
        "name": name,
      ])
    }
  }
}

// What goes back to JavaScript (index.ts Picked). No view and no main thread in it: a large picture takes a good part of a second
private enum Ready {
  static var nothing: [String: Any] { ["canceled": true] }

  static func not(_ why: String) -> [String: Any] {
    ["canceled": false, "why": why]
  }

  static func picture(_ data: Data?, name: String?) -> [String: Any] {
    guard let data, let made = Picture.ready(data) else { return not("unread") }
    return thing("picture", made.whole, mime: "image/jpeg", name: "\(name ?? "photo").jpg", small: made.small)
  }

  // `url` is the copy that Apple made for this app
  static func file(_ url: URL, most: Int) -> [String: Any] {
    defer { try? FileManager.default.removeItem(at: url) }   // she has it, or he still has his: nothing of it stays here
    let values = try? url.resourceValues(forKeys: [.contentTypeKey, .fileSizeKey])
    // a picture goes the way of a picture also out of his files: made small, and without the place where it was taken
    if values?.contentType?.conforms(to: .image) == true, let data = try? Data(contentsOf: url, options: .mappedIfSafe), let made = Picture.ready(data) {
      return thing("picture", made.whole, mime: "image/jpeg", name: "\(url.deletingPathExtension().lastPathComponent).jpg", small: made.small)
    }
    guard let size = values?.fileSize, size > 0 else { return not("unread") }
    guard size <= most else { return not("big") }
    guard let data = try? Data(contentsOf: url) else { return not("unread") }
    return thing("file", data, mime: values?.contentType?.preferredMIMEType ?? "application/octet-stream", name: url.lastPathComponent)
  }

  // id: new for each thing, also for the same picture picked twice. Under one id she keeps one thing for good
  private static func thing(_ kind: String, _ data: Data, mime: String, name: String, small: Data? = nil) -> [String: Any] {
    var it: [String: Any] = [
      "canceled": false, "id": UUID().uuidString, "kind": kind, "base64": data.base64EncodedString(), "mime": mime, "name": name,
    ]
    if let small { it["small"] = small.base64EncodedString() }
    return it
  }
}

// One thing that he picks. Everything here is on the main thread, where Apple calls it; only the work in Ready is not.
private final class GiveSession: NSObject, PHPickerViewControllerDelegate, UIImagePickerControllerDelegate, UINavigationControllerDelegate,
  UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
  private let most: Int
  private var done: (([String: Any]) -> Void)?
  private var result: [String: Any]?
  private var left = false
  private var stays: GiveSession?   // Apple's pickers do not hold whom they tell: it holds itself until it has answered

  init(most: Int, done: @escaping ([String: Any]) -> Void) {
    self.most = most
    self.done = done
    super.init()
    stays = self
  }

  // the answer goes back once it is there and Apple's picker has left the screen: then his line takes the keyboard again
  private func has(_ what: [String: Any]) {
    if result == nil { result = what }
    answers()
  }

  private func leaves() {
    left = true
    answers()
  }

  private func answers() {
    guard left, let result, let done else { return }
    self.done = nil
    stays = nil
    done(result)
  }

  private func closes(_ picker: UIViewController) {
    picker.dismiss(animated: true) { self.leaves() }
    DispatchQueue.main.asyncAfter(deadline: .now() + 2) { self.leaves() }   // whatever becomes of the movement: his line never waits for it longer
  }

  // he swiped the sheet down
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    has(Ready.nothing)
    leaves()
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    closes(picker)
    guard let provider = results.first?.itemProvider else {
      has(Ready.nothing)
      return
    }
    let name = provider.suggestedName
    provider.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, _ in
      DispatchQueue.global(qos: .userInitiated).async {
        let made = Ready.picture(data, name: name)
        DispatchQueue.main.async { self.has(made) }
      }
    }
  }

  func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
    closes(picker)
    let image = info[.originalImage] as? UIImage
    DispatchQueue.global(qos: .userInitiated).async {
      let made = Ready.picture(image?.jpegData(compressionQuality: 1), name: nil)   // it says in its JPEG how the phone was held: Picture.swift turns it by that
      DispatchQueue.main.async { self.has(made) }
    }
  }

  func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
    closes(picker)
    has(Ready.nothing)
  }

  // Apple's file picker closes by itself
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { self.leaves() }
    guard let url = urls.first else {
      has(Ready.nothing)
      return
    }
    let most = self.most
    DispatchQueue.global(qos: .userInitiated).async {
      let made = Ready.file(url, most: most)
      DispatchQueue.main.async { self.has(made) }
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { self.leaves() }
    has(Ready.nothing)
  }
}

public class PhoneMediaModule: Module {
  private var session: PickerSession?

  // from: photo (no permission: the picker is not in this app, and only the one he touches comes over), camera, or file
  @MainActor private func opens(_ from: String, _ most: Int, _ promise: Promise) {
    guard let over = appContext?.utilities?.currentViewController() else {
      promise.resolve(Ready.nothing)
      return
    }
    let session = GiveSession(most: most) { promise.resolve($0) }
    switch from {
    case "camera":
      let picker = UIImagePickerController()
      picker.sourceType = .camera
      picker.mediaTypes = [UTType.image.identifier]
      picker.modalPresentationStyle = .fullScreen
      picker.delegate = session
      over.present(picker, animated: true)
    case "file":
      let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.data], asCopy: true)
      picker.delegate = session
      picker.presentationController?.delegate = session
      over.present(picker, animated: true)
    default:
      var config = PHPickerConfiguration()
      config.selectionLimit = 1
      config.filter = .images
      config.preferredAssetRepresentationMode = .current   // as it lies there; Picture.swift makes the JPEG, so Apple need not make one first
      let picker = PHPickerViewController(configuration: config)
      picker.delegate = session
      picker.presentationController?.delegate = session
      over.present(picker, animated: true)
    }
  }

  // Apple asks him once, the first time. Where the camera is off for this app, Apple's picker would show him a black picture: there her note says so, and where he turns it on
  @MainActor private func camera(_ most: Int, _ promise: Promise) {
    guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
      promise.resolve(Ready.not("camera"))
      return
    }
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      opens("camera", most, promise)
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { yes in
        DispatchQueue.main.async {
          if yes { self.opens("camera", most, promise) } else { promise.resolve(Ready.nothing) }
        }
      }
    default:
      promise.resolve(Ready.not("camera"))
    }
  }

  public func definition() -> ModuleDefinition {
    Name("PhoneMedia")

    // most: so many bytes of a file go to her in one go
    AsyncFunction("pick") { (from: String, most: Int, promise: Promise) in
      DispatchQueue.main.async {
        if from == "camera" { self.camera(most, promise) } else { self.opens(from, most, promise) }
      }
    }

    // what he sent here out of another app ("Copy to ..."). address: the copy that iOS made for this app, inside its own folder; once it was read it is gone
    AsyncFunction("take") { (address: String, most: Int, promise: Promise) in
      let home = URL(fileURLWithPath: NSHomeDirectory()).resolvingSymlinksInPath().path
      guard let url = URL(string: address), url.isFileURL, url.resolvingSymlinksInPath().path.hasPrefix(home) else {
        promise.resolve(Ready.not("unread"))
        return
      }
      DispatchQueue.global(qos: .userInitiated).async { promise.resolve(Ready.file(url, most: most)) }
    }

    AsyncFunction("pickScreenshot") { (screenshotsOnly: Bool, promise: Promise) in
      DispatchQueue.main.async {
        guard self.session == nil else {
          promise.resolve(["canceled": false, "error": "A screenshot picker is already open."])
          return
        }
        guard let vc = self.appContext?.utilities?.currentViewController() else {
          promise.resolve(["canceled": false, "error": "No screen is ready to open the picker."])
          return
        }
        var config = PHPickerConfiguration()
        config.selectionLimit = 1
        config.filter = screenshotsOnly ? .screenshots : .images
        let picker = PHPickerViewController(configuration: config)
        let active = PickerSession { [weak self] result in
          self?.session = nil
          promise.resolve(result)
        }
        self.session = active
        picker.delegate = active
        picker.presentationController?.delegate = active
        vc.present(picker, animated: true)
      }
    }
  }
}
